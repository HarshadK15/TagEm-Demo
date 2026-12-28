import secrets
from importlib import reload

from fastapi.testclient import TestClient

from backend import server


def test_local_round_and_session_reset(monkeypatch):
    monkeypatch.delenv("TAGEM_LOCAL_MONGO", raising=False)
    reload(server)
    with TestClient(server.app) as client:

        def signup(player):
            body = {
                "name": player,
                "email": f"{player}@example.com",
                "password": secrets.token_urlsafe(16),
            }
            res = client.post("/api/auth/signup", json=body)
            assert res.status_code == 200
            return {"Authorization": "Bearer " + res.json()["token"]}, res.json()["user"]["id"]

        a, first = signup("player1")
        b, second = signup("player2")
        game = client.post("/api/games/create", json={"name": "Demo"}, headers=a).json()["id"]
        assert client.post("/api/games/join", json={"game_id": game}, headers=b).status_code == 200
        assert client.post(f"/api/games/{game}/start", headers=b).status_code == 403
        assert client.post(f"/api/games/{game}/start", headers=a).status_code == 200
        status = client.get(f"/api/games/{game}", headers=a).json()
        assert status["my_target"]["id"] == second
        assert "target_assignments" not in status["game"]
        payload = {
            "game_id": game,
            "target_id": second,
            "latitude": 0.01,
            "longitude": 0.01,
            "photo_data": "demo-tag",
        }
        assert client.post("/api/tags/create", json=payload, headers=a).status_code == 200
        pending = client.get("/api/tags/pending", headers=b).json()
        assert pending[0]["tagger_name"] == "player1"
        confirm = {"tag_id": pending[0]["id"], "status": "confirmed"}
        assert client.post("/api/tags/confirm", json=confirm, headers=a).status_code == 403
        assert client.post("/api/tags/confirm", json=confirm, headers=b).status_code == 200
        assert client.post("/api/tags/confirm", json=confirm, headers=b).status_code == 409
        assert client.get(f"/api/games/{game}", headers=a).json()["game"]["winner_id"] == first
        previous_key = server.JWT_SECRET
    reload(server)
    assert previous_key != server.JWT_SECRET
    with TestClient(server.app) as restarted:
        assert restarted.get("/api/auth/me", headers=a).status_code == 401
