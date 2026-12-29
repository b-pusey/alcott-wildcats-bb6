# Alcott Wildcats BB6 — Branch, Deploy & Remote Workflow Rules

- **Branches:**
  - `dev` = staging / work-in-progress branch, hosted on Firebase Hosting (`https://alcott-wildcats-bb6.web.app/`). Always do new feature work and testing on `dev` first unless Coach explicitly asks for both `dev` and `main`.
  - `main` = live production site hosted on GitHub Pages (`https://b-pusey.github.io/alcott-wildcats-bb6/`).
- **Dev-Only Features (Do NOT Promote Unless Explicitly Asked):**
  - Keep `roster.html`, `css/roster.css`, `js/roster.js`, `assets/roster/*`, and `Roster` nav links strictly on `dev` — never promote them to `main` unless Coach explicitly asks.
- **Zero-PII Verification:**
  - Always run `python3 tools/check_pii.py` before committing to either branch.
- **TeamSnap Integration:**
  - Team ID is `10827998`. Use `python3 tools/teamsnap_cli.py` (reads `TEAMSNAP_ACCESS_TOKEN` env var) and `python3 tools/sync_teamsnap.py`.
  - GitHub Actions (`.github/workflows/sync-teamsnap.yml`) automatically syncs `data/rsvp.json`, `data/roster.json`, and `data/standings.json` to `main` every 5 minutes.
- **Firebase Live Stats:**
  - Firebase project ID is `alcott-wildcats-bb6` (free Spark tier).
  - `firestore.rules` controls `/liveGames/{gameId}` (public read, verified Official Scorer write via `/scorerSessions/{uid}` validated against `/config/scorer`).
  - Never commit the private Official Scorer key or `FIREBASE_TOKEN` into the repository.
