#!/usr/bin/env python3
"""Sync live B6B division standings from TeamSnap into data/standings.json.
Public-safe: exports only team name, wins, losses, ties (zero PII).
"""
import json
import subprocess
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "data" / "standings.json"


def clean_name(raw):
    for prefix in ("B6B ", "BB6 ", "B6A "):
        if raw.startswith(prefix):
            return raw[len(prefix):].strip()
    return raw.strip()


def main():
    raw = subprocess.check_output([
        str(Path.home() / ".config" / "teamsnap" / "teamsnap.py"),
        "raw", "GET", "/division_team_standings/search?team_id=10827998"
    ]).decode()
    items = json.loads(raw)["collection"].get("items", [])

    teams = {}
    for it in items:
        d = {x["name"]: x["value"] for x in it["data"]}
        tname = (d.get("team_name") or "").strip()
        if not tname.startswith(("B6B ", "BB6 ")):
            continue
        w = int(d.get("wins") or 0)
        l = int(d.get("losses") or 0)
        t = int(d.get("ties") or 0)
        rec = f"{w}-{l}" if t == 0 else f"{w}-{l}-{t}"
        teams[clean_name(tname)] = {"wins": w, "losses": l, "ties": t, "record": rec}

    payload = {
        "source": "TeamSnap Northside Basketball League (B6B)",
        "syncedAt": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
        "teams": teams,
    }
    OUT.write_text(json.dumps(payload, indent=2))
    print(f"Synced {len(teams)} B6B teams -> {OUT}")
    for k, v in sorted(teams.items()):
        print(f"  {k}: ({v['record']})")


if __name__ == "__main__":
    main()
