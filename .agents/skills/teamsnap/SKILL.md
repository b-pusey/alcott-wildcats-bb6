---
name: teamsnap
description: Read and update TeamSnap schedules, events, locations, opponents, and roster via the repo's portable TeamSnap API v3 CLI (tools/teamsnap_cli.py) and RSVP sync script (tools/sync_teamsnap.py). Use whenever the user asks to view, add, update, or delete TeamSnap games/practices, or sync TeamSnap schedule/RSVP data to the website.
---

# TeamSnap API v3 CLI (Portable — Remote & Local)

Use `python3 tools/teamsnap_cli.py` for TeamSnap reads/writes and `python3 tools/sync_teamsnap.py` to refresh `data/rsvp.json`, `data/roster.json` (jersey numbers only), and `data/standings.json`.

- **Authentication:** Reads `TEAMSNAP_ACCESS_TOKEN` from environment variables (set in Antigravity Remote Settings → Environment, or GitHub Actions Secrets), falling back to `~/.config/teamsnap/tokens.json` when run locally. **Never** commit or log the token.
- **Default Team:** Alcott BB6 26-27 (`team_id: 10827998`).

## Privacy & Safety Rules
- **Zero Youth PII:** Never write minors' full last names, emails, phone numbers, addresses, or birthdates into tracked repo files. Always run `python3 tools/check_pii.py` before committing.
- **Confirm before destructive actions:** Always confirm with the user before deleting events or passing `--notify` unless explicitly requested.

## Common Commands

```bash
# Sync public-safe RSVPs, jersey numbers, and standings into data/
python3 tools/sync_teamsnap.py

# List schedule, locations, opponents, or roster members
python3 tools/teamsnap_cli.py events
python3 tools/teamsnap_cli.py events --json
python3 tools/teamsnap_cli.py locations
python3 tools/teamsnap_cli.py opponents
python3 tools/teamsnap_cli.py members

# Create a practice or game (ISO-8601 with Chicago offset, e.g. -06:00)
python3 tools/teamsnap_cli.py create-event --start "2027-01-05T16:15:00-06:00" --end "2027-01-05T17:30:00-06:00" --name "Practice" --location-id LOCATION_ID
python3 tools/teamsnap_cli.py create-event --is-game --start "2027-01-09T10:00:00-06:00" --opponent-id OPP_ID --location-id LOC_ID --home-away h

# Update an existing event
python3 tools/teamsnap_cli.py update-event EVENT_ID --start "2027-01-05T16:30:00-06:00" --end "2027-01-05T17:45:00-06:00"
python3 tools/teamsnap_cli.py update-event EVENT_ID --notes "Arrive 15 min early"
python3 tools/teamsnap_cli.py update-event EVENT_ID --points-for 32 --points-against 24
python3 tools/teamsnap_cli.py update-event EVENT_ID --is-canceled true

# Raw TeamSnap v3 API request
python3 tools/teamsnap_cli.py raw GET /me
```
