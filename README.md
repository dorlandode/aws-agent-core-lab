# Team arcade game + leaderboard

Start everything (page and leaderboard, one port) from this directory:

    node server.js        # or: npm start

Open http://localhost:3000 (set `PORT` to change). No install step; Node 18+ and no dependencies.

- Page: `public/` is served at `/` (hand-authored by the frontend).
- `GET /api/scores` → `{scores:[{name,score,created_at}]}` top 10, score desc, ties earlier first.
- `POST /api/scores` `{name,score}` → 201 `{entry,scores}`. Name is trimmed, 1–20 chars; score an integer 0–10000. Bad input or malformed JSON → 400 `{error}`.
- Scores persist in `data/scores.json` (created on first run, git-ignored; override with `SCORES_FILE`), so they survive restarts.
