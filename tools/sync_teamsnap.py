#!/usr/bin/env python3
"""
Sync public-safe RSVPs (data/rsvp.json) and NBL division standings (data/standings.json)
from TeamSnap API v3 for Alcott BB6 26-27 (team_id 10827998).

- Reads TEAMSNAP_ACCESS_TOKEN from env (GitHub Actions secret) or falls back to
  local ~/.config/teamsnap/tokens.json when run on Coach's Mac.
- Exports ZERO PII (no emails, phones, addresses, or full last names — only
  player slug IDs matching data/roster.json + in/out/maybe/none status).
"""

import json
import os
import re
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

TEAM_ID = 10827998
API_BASE = "https://api.teamsnap.com/v3"
REPO_ROOT = Path(__file__).resolve().parent.parent
ROSTER_PATH = REPO_ROOT / "data" / "roster.json"
SCHEDULE_PATH = REPO_ROOT / "data" / "schedule.json"
RSVP_PATH = REPO_ROOT / "data" / "rsvp.json"
STANDINGS_PATH = REPO_ROOT / "data" / "standings.json"

STATUS_MAP = {
    1: "in",
    0: "out",
    2: "maybe",
    None: "none",
}

TEAM_NAME_MAP = {
    "B6B Alcott": "Alcott",
    "BB6 Alcott": "Alcott",
    "B6B Hawthorne": "Hawthorne",
    "B6B Hamilton": "Hamilton",
    "B6B Sacred Heart": "Sacred Heart",
    "B6B NPES": "NPES",
    "B6B RPMS": "RPMS",
    "B6B Coonley": "Coonley",
    "B6B Daystar Academy": "Daystar Academy",
    "B6B Burley": "Burley",
    "B6B Waters": "Waters",
}


def get_token() -> str:
    env_tok = os.environ.get("TEAMSNAP_ACCESS_TOKEN", "").strip()
    if env_tok:
        return env_tok
    local_path = Path.home() / ".config" / "teamsnap" / "tokens.json"
    if local_path.exists():
        data = json.loads(local_path.read_text(encoding="utf-8"))
        tok = (data.get("access_token") or "").strip()
        if tok:
            return tok
    raise RuntimeError("Missing TEAMSNAP_ACCESS_TOKEN (env var or ~/.config/teamsnap/tokens.json)")


def ts_get(path: str, token: str) -> dict:
    req = urllib.request.Request(
        f"{API_BASE}{path}",
        headers={
            "Authorization": f"Bearer {token}",
            "Accept": "application/json",
            "User-Agent": "alcott-wildcats-sync/1.0",
        },
    )
    with urllib.request.urlopen(req, timeout=25) as resp:
        return json.loads(resp.read().decode("utf-8"))


def items_to_dicts(payload: dict) -> list:
    out = []
    for item in payload.get("collection", {}).get("items", []):
        out.append({d["name"]: d["value"] for d in item.get("data", [])})
    return out


def player_key(first: str, last_initial: str) -> tuple:
    return (first.strip().lower(), (last_initial or "").strip()[:1].lower())


def sync_rsvps(token: str, now_iso: str) -> None:
    roster = json.loads(ROSTER_PATH.read_text(encoding="utf-8"))
    key_to_id = {
        player_key(p["first"], p.get("lastInitial", "")): p["id"]
        for p in roster.get("players", [])
    }

    schedule = json.loads(SCHEDULE_PATH.read_text(encoding="utf-8"))
    game_ids = [str(g["id"]) for g in schedule.get("games", []) if not g.get("canceled")]

    # Map TeamSnap member_id -> opaque roster ID (p01..p12) in memory only; never write full names
    members = items_to_dicts(ts_get(f"/members/search?team_id={TEAM_ID}", token))
    member_to_id = {}
    jersey_by_id = {}
    for m in members:
        if m.get("is_non_player"):
            continue
        k = player_key(m.get("first_name") or "", m.get("last_name") or "")
        pid = key_to_id.get(k)
        if pid:
            member_to_id[m["id"]] = pid
            raw_num = str(m.get("jersey_number") or "").strip()
            if raw_num.isdigit():
                jersey_by_id[pid] = int(raw_num)

    # Sync numeric jersey_number updates from TeamSnap into data/roster.json (zero PII)
    roster_changed = False
    for p in roster.get("players", []):
        synced_num = jersey_by_id.get(p["id"])
        if synced_num is not None and p.get("number") != synced_num:
            p["number"] = synced_num
            roster_changed = True
    if jersey_by_id and roster.get("placeholderNumbers"):
        roster["placeholderNumbers"] = False
        roster_changed = True
    if roster_changed:
        ROSTER_PATH.write_text(json.dumps(roster, indent=2) + "\n", encoding="utf-8")
        print(f"Updated {ROSTER_PATH.name} jersey numbers ({len(jersey_by_id)} synced).")

    # Pull availabilities for all scheduled games in one query per event (clean & exact)
    game_id_set = set(game_ids)
    games_rsvp = {}
    for gid in game_ids:
        if not gid.isdigit():
            continue
        avails = items_to_dicts(ts_get(f"/availabilities/search?event_id={gid}", token))
        status_by_id = {}
        for a in avails:
            pid = member_to_id.get(a.get("member_id"))
            if not pid:
                continue
            status_by_id[pid] = STATUS_MAP.get(a.get("status_code"), "none")
        games_rsvp[gid] = dict(sorted(status_by_id.items()))

    # Pull availabilities for all TeamSnap practices (non-game events not in games list)
    all_events = items_to_dicts(ts_get(f"/events/search?team_id={TEAM_ID}", token))
    practice_ids = [
        str(e["id"])
        for e in all_events
        if not e.get("is_game") and not e.get("is_canceled") and str(e.get("id")) not in game_id_set
    ]
    practices_rsvp = {}
    for pid in practice_ids:
        if not pid.isdigit():
            continue
        avails = items_to_dicts(ts_get(f"/availabilities/search?event_id={pid}", token))
        status_by_id = {}
        for a in avails:
            player_id = member_to_id.get(a.get("member_id"))
            if not player_id:
                continue
            status_by_id[player_id] = STATUS_MAP.get(a.get("status_code"), "none")
        practices_rsvp[pid] = dict(sorted(status_by_id.items()))

    # Preserve existing updatedAt if RSVP statuses didn't change (prevents noisy commits)
    prev = {}
    if RSVP_PATH.exists():
        try:
            prev = json.loads(RSVP_PATH.read_text(encoding="utf-8"))
        except Exception:
            prev = {}

    if prev.get("games") == games_rsvp and prev.get("practices") == practices_rsvp:
        print("RSVPs unchanged.")
        return

    out = {
        "source": "TeamSnap",
        "updatedAt": now_iso,
        "games": games_rsvp,
        "practices": practices_rsvp,
    }
    RSVP_PATH.write_text(json.dumps(out, indent=2) + "\n", encoding="utf-8")
    print(f"Updated {RSVP_PATH.name} ({len(games_rsvp)} games, {len(practices_rsvp)} practices).")


def sync_standings(token: str, now_iso: str) -> None:
    rows = items_to_dicts(ts_get(f"/division_team_standings/search?team_id={TEAM_ID}", token))
    teams = {}
    for r in rows:
        raw_name = (r.get("team_name") or "").strip()
        short = TEAM_NAME_MAP.get(raw_name)
        if not short:
            continue
        w = int(r.get("wins") or 0)
        l = int(r.get("losses") or 0)
        t = int(r.get("ties") or 0)
        pf = int(r.get("points_for_team") or 0)
        pa = int(r.get("points_for_opponent") or 0)
        rec = f"{w}-{l}-{t}" if t else f"{w}-{l}"
        teams[short] = {
            "wins": w,
            "losses": l,
            "ties": t,
            "pf": pf,
            "pa": pa,
            "record": rec,
        }

    if not teams:
        print("Standings returned empty; keeping existing standings.json.")
        return

    sorted_teams = dict(sorted(teams.items()))
    prev = {}
    if STANDINGS_PATH.exists():
        try:
            prev = json.loads(STANDINGS_PATH.read_text(encoding="utf-8"))
        except Exception:
            prev = {}

    if prev.get("teams") == sorted_teams:
        print("Standings unchanged.")
        return

    out = {
        "source": "TeamSnap",
        "division": "NBL · B6B",
        "updatedAt": now_iso,
        "teams": sorted_teams,
    }
    STANDINGS_PATH.write_text(json.dumps(out, indent=2) + "\n", encoding="utf-8")
    print(f"Updated {STANDINGS_PATH.name} ({len(sorted_teams)} teams).")


def main() -> None:
    token = get_token()
    now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    sync_rsvps(token, now_iso)
    sync_standings(token, now_iso)


if __name__ == "__main__":
    main()
