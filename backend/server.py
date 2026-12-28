import math
import os
import random
import secrets
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timedelta
from typing import Annotated, Literal

import bcrypt
import jwt
from fastapi import APIRouter, Depends, FastAPI, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from mongomock_motor import AsyncMongoMockClient
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, EmailStr, Field
from starlette.middleware.cors import CORSMiddleware

# Run without a database service by default. Only local MongoDB is supported.
client = (
    AsyncIOMotorClient("mongodb://127.0.0.1:27017")
    if os.getenv("TAGEM_LOCAL_MONGO") == "1"
    else AsyncMongoMockClient()
)
db = client["tagem_demo"]


@asynccontextmanager
async def lifespan(app: FastAPI):
    yield
    client.close()


app = FastAPI(lifespan=lifespan)

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Security
security = HTTPBearer()
# One process-local key per launch. Restarting the API ends existing sessions.
JWT_SECRET = secrets.token_urlsafe(48)
JWT_ALGORITHM = "HS256"


# Models
class User(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    email: EmailStr
    name: str
    password_hash: str
    latitude: float | None = None
    longitude: float | None = None
    is_active: bool = True
    created_at: datetime = Field(default_factory=datetime.utcnow)


class UserSignup(BaseModel):
    email: EmailStr
    name: str
    password: str = Field(min_length=8, max_length=72)


class UserLogin(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=72)


class UserProfile(BaseModel):
    id: str
    email: str
    name: str
    latitude: float | None = None
    longitude: float | None = None
    is_active: bool


class LocationUpdate(BaseModel):
    latitude: float
    longitude: float


class Game(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    creator_id: str
    players: list[str] = []
    game_state: str = "waiting"  # waiting, active, finished
    target_assignments: dict = {}  # player_id -> target_id
    eliminated_players: list[str] = []
    winner_id: str | None = None
    created_at: datetime = Field(default_factory=datetime.utcnow)


class GameCreate(BaseModel):
    name: str


class JoinGame(BaseModel):
    game_id: str


class PhotoTag(BaseModel):
    tagger_name: str | None = None
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    game_id: str
    tagger_id: str
    target_id: str
    photo_data: str  # synthetic tag marker
    latitude: float
    longitude: float
    timestamp: datetime = Field(default_factory=datetime.utcnow)
    status: str = "pending"  # pending, confirmed, disputed


class PhotoTagCreate(BaseModel):
    game_id: str
    target_id: str
    photo_data: Literal["demo-tag"]
    latitude: float
    longitude: float


class TagConfirmation(BaseModel):
    tag_id: str
    status: Literal["confirmed", "disputed"]


# Auth functions
def hash_password(password: str) -> str:
    if len(password.encode()) > 72:
        raise HTTPException(status_code=400, detail="Password exceeds 72 bytes")
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(password: str, hashed: str) -> bool:
    return len(password.encode()) <= 72 and bcrypt.checkpw(
        password.encode("utf-8"), hashed.encode("utf-8")
    )


def create_jwt_token(user_id: str) -> str:
    payload = {"user_id": user_id, "exp": datetime.utcnow() + timedelta(hours=1)}
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


async def get_current_user(credentials: Annotated[HTTPAuthorizationCredentials, Depends(security)]):
    try:
        payload = jwt.decode(credentials.credentials, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user_id = payload.get("user_id")
        user = await db.users.find_one({"id": user_id})
        if not user:
            raise HTTPException(status_code=401, detail="Invalid token")
        return UserProfile(**user)
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token") from None


# Utility functions
def calculate_distance(lat1, lon1, lat2, lon2):
    """Calculate distance between two points in miles"""
    R = 3959  # Earth's radius in miles
    lat1_rad = math.radians(lat1)
    lon1_rad = math.radians(lon1)
    lat2_rad = math.radians(lat2)
    lon2_rad = math.radians(lon2)

    dlat = lat2_rad - lat1_rad
    dlon = lon2_rad - lon1_rad

    a = math.sin(dlat / 2) ** 2 + math.cos(lat1_rad) * math.cos(lat2_rad) * math.sin(dlon / 2) ** 2
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))

    return R * c


def assign_targets_randomly(players):
    """Assign each player a random target from other players"""
    if len(players) < 2:
        return {}

    shuffled_players = players.copy()
    random.shuffle(shuffled_players)

    assignments = {}
    for i in range(len(shuffled_players)):
        current_player = shuffled_players[i]
        target_player = shuffled_players[(i + 1) % len(shuffled_players)]
        assignments[current_player] = target_player

    return assignments


# Authentication routes
@api_router.post("/auth/signup")
async def signup(user_data: UserSignup):
    if not user_data.email.endswith("@example.com"):
        raise HTTPException(400, "Use a fictional @example.com address for this demo")
    # Check if user exists
    existing_user = await db.users.find_one({"email": user_data.email})
    if existing_user:
        raise HTTPException(status_code=400, detail="Email already registered")

    # Create user
    hashed_password = hash_password(user_data.password)
    user = User(email=user_data.email, name=user_data.name, password_hash=hashed_password)

    await db.users.insert_one(user.model_dump())

    # Create token
    token = create_jwt_token(user.id)

    return {"token": token, "user": UserProfile(**user.model_dump())}


@api_router.post("/auth/login")
async def login(login_data: UserLogin):
    # Find user
    user = await db.users.find_one({"email": login_data.email})
    if not user or not verify_password(login_data.password, user["password_hash"]):
        raise HTTPException(status_code=400, detail="Invalid credentials")

    # Create token
    token = create_jwt_token(user["id"])

    return {"token": token, "user": UserProfile(**user)}


@api_router.get("/auth/me")
async def get_me(current_user: Annotated[UserProfile, Depends(get_current_user)]):
    return current_user


# Location routes
@api_router.post("/location/update")
async def update_location(
    location: LocationUpdate, current_user: Annotated[UserProfile, Depends(get_current_user)]
):
    await db.users.update_one(
        {"id": current_user.id},
        {"$set": {"latitude": location.latitude, "longitude": location.longitude}},
    )
    return {"message": "Location updated"}


@api_router.get("/location/nearby")
async def get_nearby_players(current_user: Annotated[UserProfile, Depends(get_current_user)]):
    # Get current user's location
    user = await db.users.find_one({"id": current_user.id})
    if not user.get("latitude") or not user.get("longitude"):
        return {"players": []}

    # Find all users with location
    all_users = await db.users.find(
        {
            "latitude": {"$exists": True, "$ne": None},
            "longitude": {"$exists": True, "$ne": None},
            "id": {"$ne": current_user.id},
            "is_active": True,
        }
    ).to_list(1000)

    nearby_players = []
    for other_user in all_users:
        distance = calculate_distance(
            user["latitude"], user["longitude"], other_user["latitude"], other_user["longitude"]
        )
        if distance <= 2.0:  # Within 2 miles
            nearby_players.append(
                {"id": other_user["id"], "name": other_user["name"], "distance": round(distance, 2)}
            )

    return {"players": nearby_players}


# Game routes
@api_router.post("/games/create")
async def create_game(
    game_data: GameCreate, current_user: Annotated[UserProfile, Depends(get_current_user)]
):
    game = Game(name=game_data.name, creator_id=current_user.id, players=[current_user.id])

    await db.games.insert_one(game.model_dump())
    return game


@api_router.get("/games")
async def get_available_games(current_user: Annotated[UserProfile, Depends(get_current_user)]):
    games = await db.games.find({"game_state": "waiting"}).to_list(1000)

    return [Game(**game) for game in games]


@api_router.post("/games/join")
async def join_game(
    join_data: JoinGame, current_user: Annotated[UserProfile, Depends(get_current_user)]
):
    # Find game
    game = await db.games.find_one({"id": join_data.game_id})
    if not game:
        raise HTTPException(status_code=404, detail="Game not found")

    if game["game_state"] != "waiting":
        raise HTTPException(status_code=400, detail="Game already started")

    if current_user.id in game["players"]:
        raise HTTPException(status_code=400, detail="Already in game")

    # Add player to game
    await db.games.update_one({"id": join_data.game_id}, {"$push": {"players": current_user.id}})

    return {"message": "Joined game successfully"}


@api_router.post("/games/{game_id}/start")
async def start_game(game_id: str, current_user: Annotated[UserProfile, Depends(get_current_user)]):
    # Find game
    game = await db.games.find_one({"id": game_id})
    if not game:
        raise HTTPException(status_code=404, detail="Game not found")

    if game["creator_id"] != current_user.id:
        raise HTTPException(status_code=403, detail="Only game creator can start")

    if len(game["players"]) < 2:
        raise HTTPException(status_code=400, detail="Need at least 2 players to start")

    if game["game_state"] != "waiting":
        raise HTTPException(status_code=409, detail="Game already started")
    # Assign targets
    target_assignments = assign_targets_randomly(game["players"])

    # Update game
    await db.games.update_one(
        {"id": game_id},
        {"$set": {"game_state": "active", "target_assignments": target_assignments}},
    )

    return {"message": "Game started"}


@api_router.get("/games/{game_id}")
async def get_game_status(
    game_id: str, current_user: Annotated[UserProfile, Depends(get_current_user)]
):
    game = await db.games.find_one({"id": game_id})
    if not game:
        raise HTTPException(status_code=404, detail="Game not found")

    if current_user.id not in game["players"]:
        raise HTTPException(status_code=403, detail="Not a player in this game")

    # Get player names
    player_users = await db.users.find({"id": {"$in": game["players"]}}).to_list(1000)
    player_names = {user["id"]: user["name"] for user in player_users}

    # Get current player's target
    my_target_id = game["target_assignments"].get(current_user.id)
    my_target_name = player_names.get(my_target_id) if my_target_id else None

    return {
        "game": Game(**game).model_dump(exclude={"target_assignments"}),
        "player_names": player_names,
        "my_target": {"id": my_target_id, "name": my_target_name} if my_target_id else None,
    }


# Photo tagging routes
@api_router.post("/tags/create")
async def create_photo_tag(
    tag_data: PhotoTagCreate, current_user: Annotated[UserProfile, Depends(get_current_user)]
):
    # Verify game and player status
    game = await db.games.find_one({"id": tag_data.game_id})
    if not game:
        raise HTTPException(status_code=404, detail="Game not found")

    if game["game_state"] != "active":
        raise HTTPException(status_code=400, detail="Game not active")

    if current_user.id not in game["players"]:
        raise HTTPException(status_code=403, detail="Not a player in this game")

    if current_user.id in game["eliminated_players"]:
        raise HTTPException(status_code=400, detail="You are eliminated")

    # Verify target assignment
    if game["target_assignments"].get(current_user.id) != tag_data.target_id:
        raise HTTPException(status_code=400, detail="Invalid target")

    if await db.photo_tags.find_one(
        {"game_id": tag_data.game_id, "target_id": tag_data.target_id, "status": "pending"}
    ):
        raise HTTPException(409, "A tag is already pending")
    # Create photo tag
    photo_tag = PhotoTag(
        game_id=tag_data.game_id,
        tagger_id=current_user.id,
        target_id=tag_data.target_id,
        photo_data=tag_data.photo_data,
        latitude=tag_data.latitude,
        longitude=tag_data.longitude,
    )

    await db.photo_tags.insert_one(photo_tag.model_dump())

    return photo_tag


@api_router.get("/tags/pending")
async def get_pending_tags(current_user: Annotated[UserProfile, Depends(get_current_user)]):
    # Find tags where current user is the target
    tags = await db.photo_tags.find({"target_id": current_user.id, "status": "pending"}).to_list(
        1000
    )

    # Get tagger names
    tagger_ids = [tag["tagger_id"] for tag in tags]
    taggers = await db.users.find({"id": {"$in": tagger_ids}}).to_list(1000)
    tagger_names = {user["id"]: user["name"] for user in taggers}

    for tag in tags:
        tag["tagger_name"] = tagger_names.get(tag["tagger_id"])

    return [PhotoTag(**tag) for tag in tags]


@api_router.post("/tags/confirm")
async def confirm_tag(
    confirmation: TagConfirmation, current_user: Annotated[UserProfile, Depends(get_current_user)]
):
    # Find tag
    tag = await db.photo_tags.find_one({"id": confirmation.tag_id})
    if not tag:
        raise HTTPException(status_code=404, detail="Tag not found")

    if tag["target_id"] != current_user.id:
        raise HTTPException(status_code=403, detail="Can only confirm your own tags")

    # Only the first decision may change game state.
    updated = await db.photo_tags.update_one(
        {"id": confirmation.tag_id, "status": "pending"}, {"$set": {"status": confirmation.status}}
    )

    if not updated.modified_count:
        raise HTTPException(status_code=409, detail="Tag already reviewed")
    # If confirmed, handle game progression
    if confirmation.status == "confirmed":
        game = await db.games.find_one({"id": tag["game_id"]})

        # Eliminate the tagged player
        eliminated_players = game["eliminated_players"] + [current_user.id]

        # Reassign target: tagger gets target's target
        new_assignments = game["target_assignments"].copy()
        tagger_id = tag["tagger_id"]
        my_target = new_assignments.get(current_user.id)

        if my_target:
            new_assignments[tagger_id] = my_target

        # Remove eliminated player from assignments
        if current_user.id in new_assignments:
            del new_assignments[current_user.id]

        # Check for winner
        active_players = [p for p in game["players"] if p not in eliminated_players]
        winner_id = None
        game_state = "active"

        if len(active_players) <= 1:
            winner_id = active_players[0] if active_players else None
            game_state = "finished"

        # Update game
        await db.games.update_one(
            {"id": tag["game_id"]},
            {
                "$set": {
                    "eliminated_players": eliminated_players,
                    "target_assignments": new_assignments,
                    "winner_id": winner_id,
                    "game_state": game_state,
                }
            },
        )

    return {"message": "Tag status updated"}


# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=False,
    allow_origins=["http://127.0.0.1:5173"],
    allow_methods=["GET", "POST"],
    allow_headers=["Authorization", "Content-Type"],
)
