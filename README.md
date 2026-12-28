# TagEm Demo

A local multiplayer game of tag built with React, FastAPI and a MongoDB-compatible data store. A player starts a round, each participant gets a target, and the target can confirm or dispute a tag. Confirmed tags eliminate a player and transfer their target. The last remaining player wins.

This edition uses synthetic tag cards and simulated locations. It needs no camera, GPS, cloud account or API key. Use fictional names, addresses ending in `@example.com` and disposable passwords.

## Start the API

Use Python 3.11+ and a single local process. Run these commands from the repository root.

```sh
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r backend/requirements-dev.txt
python -m pytest -q
python -m uvicorn backend.server:app --host 127.0.0.1 --port 8000
```

## Start the interface

In another terminal with Node.js 24 and npm installed, run the following from the repository root.

```sh
cd frontend
npm ci --ignore-scripts
npm start
```

1. Open [the lobby](http://127.0.0.1:5173) and register as `player1@example.com`. Create a game.
2. Open a second tab and register as `player2@example.com`. Join the waiting game.
3. Start the round in the first tab. Select **Send demo tag**.
4. In the second tab, choose **Confirm** or **Dispute**. The game polls for updates every five seconds.

## How it works

The [API](backend/server.py) handles authentication, game membership, target assignment and tag review. The [React client](frontend/src/App.jsx) keeps its session token in memory. Refreshing the tab signs the player out. The [integration test](backend/test_game.py) plays a two-person round, checks who can confirm a tag and verifies that restarting invalidates existing sessions.

The API generates its signing key at startup. The default in-memory store resets on restart. To persist local data, start your own MongoDB on the default localhost port and set `TAGEM_LOCAL_MONGO=1` before starting the API. Stored data then persists across restarts, but sessions still expire on restart.

This is a local prototype. Keep it on loopback and use synthetic data only. It has no production deployment, account recovery or moderation service.
