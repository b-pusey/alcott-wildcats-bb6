#!/usr/bin/env python3
"""Lightweight portable CLI for TeamSnap API v3 (Collection+JSON).

Works both in remote cloud environments (via TEAMSNAP_ACCESS_TOKEN env var)
and locally on macOS/Linux (falling back to ~/.config/teamsnap/tokens.json).
Zero secrets, zero hardcoded user paths, zero youth PII stored in repo.
"""

import argparse
import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

DEFAULT_TEAM_ID = 10827998
API_BASE = "https://api.teamsnap.com/v3"
CONFIG_DIR = Path.home() / ".config" / "teamsnap"
CONFIG_FILE = CONFIG_DIR / "config.json"
TOKEN_FILE = CONFIG_DIR / "tokens.json"


def get_access_token() -> str:
    env_tok = os.environ.get("TEAMSNAP_ACCESS_TOKEN", "").strip()
    if env_tok:
        return env_tok
    if TOKEN_FILE.exists():
        data = json.loads(TOKEN_FILE.read_text(encoding="utf-8"))
        tok = (data.get("access_token") or "").strip()
        if tok:
            return tok
    sys.exit(
        "Missing TeamSnap token. Set TEAMSNAP_ACCESS_TOKEN in your environment "
        "(e.g., Antigravity Remote Settings > Environment) or authenticate locally."
    )


def get_default_team_id(override=None) -> int:
    if override:
        return int(override)
    env_id = os.environ.get("TEAMSNAP_TEAM_ID", "").strip()
    if env_id.isdigit():
        return int(env_id)
    if CONFIG_FILE.exists():
        cfg = json.loads(CONFIG_FILE.read_text(encoding="utf-8"))
        if cfg.get("team_id"):
            return int(cfg["team_id"])
    return DEFAULT_TEAM_ID


def parse_cj_item(item):
    """Flatten a Collection+JSON item into a plain dict."""
    out = {}
    if "href" in item:
        out["_href"] = item["href"]
    for entry in item.get("data", []):
        out[entry["name"]] = entry.get("value")
    return out


def api_request(method, path, payload=None, params=None):
    token = get_access_token()
    url = path if path.startswith("http") else f"{API_BASE}{path}"
    if params:
        qs = urllib.parse.urlencode({k: v for k, v in params.items() if v is not None})
        if qs:
            url = f"{url}?{qs}"

    headers = {
        "Authorization": f"Bearer {token}",
        "Accept": "application/json",
        "User-Agent": "alcott-wildcats-cli/1.0",
    }
    data = None
    if payload is not None:
        headers["Content-Type"] = "application/json"
        data = json.dumps(payload).encode("utf-8")

    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=25) as resp:
            raw = resp.read().decode("utf-8")
            return json.loads(raw) if raw else {}
    except urllib.error.HTTPError as e:
        body = e.read().decode("utf-8", errors="replace")
        sys.exit(f"HTTP {e.code} {method} {url}\n{body}")


def build_cj_template(fields):
    return {
        "template": {
            "data": [{"name": k, "value": v} for k, v in fields.items() if v is not None]
        }
    }


# --- Commands ---

def cmd_me(_args):
    res = api_request("GET", "/me")
    items = [parse_cj_item(i) for i in res.get("collection", {}).get("items", [])]
    print(json.dumps(items, indent=2))


def cmd_events(args):
    team_id = get_default_team_id(args.team_id)
    params = {"team_id": team_id}
    if args.started_after:
        params["started_after"] = args.started_after
    if args.started_before:
        params["started_before"] = args.started_before
    res = api_request("GET", "/events/search", params=params)
    items = [parse_cj_item(i) for i in res.get("collection", {}).get("items", [])]
    items.sort(key=lambda x: x.get("start_date") or "")
    if args.json:
        print(json.dumps(items, indent=2))
        return
    for e in items:
        kind = "GAME" if e.get("is_game") else "EVENT"
        name = e.get("formatted_title") or e.get("name") or "(untitled)"
        loc = e.get("location_name") or ""
        start = e.get("start_date") or ""
        print(f"[{e.get('id')}] {start} | {kind:5} | {name} | {loc}")


def cmd_locations(args):
    team_id = get_default_team_id(args.team_id)
    res = api_request("GET", "/locations/search", params={"team_id": team_id})
    items = [parse_cj_item(i) for i in res.get("collection", {}).get("items", [])]
    if args.json:
        print(json.dumps(items, indent=2))
        return
    for loc in items:
        print(f"[{loc.get('id')}] {loc.get('name')} — {loc.get('address') or ''}")


def cmd_opponents(args):
    team_id = get_default_team_id(args.team_id)
    res = api_request("GET", "/opponents/search", params={"team_id": team_id})
    items = [parse_cj_item(i) for i in res.get("collection", {}).get("items", [])]
    if args.json:
        print(json.dumps(items, indent=2))
        return
    for o in items:
        print(f"[{o.get('id')}] {o.get('name')}")


def cmd_members(args):
    team_id = get_default_team_id(args.team_id)
    res = api_request("GET", "/members/search", params={"team_id": team_id})
    items = [parse_cj_item(i) for i in res.get("collection", {}).get("items", [])]
    if args.json:
        print(json.dumps(items, indent=2))
        return
    for m in items:
        role = "Non-Player" if m.get("is_non_player") else "Player"
        first = m.get("first_name") or ""
        last_init = ((m.get("last_name") or "").strip()[:1] + ".") if m.get("last_name") else ""
        num = f" #{m.get('jersey_number')}" if m.get("jersey_number") else ""
        print(f"[{m.get('id')}] {first} {last_init}{num} ({role})")


def cmd_create_event(args):
    team_id = get_default_team_id(args.team_id)
    fields = {
        "team_id": team_id,
        "start_date": args.start,
        "end_date": args.end,
        "is_game": args.is_game,
        "name": args.name,
        "location_id": int(args.location_id) if args.location_id else None,
        "opponent_id": int(args.opponent_id) if args.opponent_id else None,
        "notes": args.notes,
        "game_type_code": args.home_away,
        "tracks_availability": True,
        "notify_team": args.notify,
    }
    res = api_request("POST", "/events", payload=build_cj_template(fields))
    items = [parse_cj_item(i) for i in res.get("collection", {}).get("items", [])]
    print(json.dumps(items, indent=2))


def cmd_update_event(args):
    fields = {}
    if args.start is not None:
        fields["start_date"] = args.start
    if args.end is not None:
        fields["end_date"] = args.end
    if args.name is not None:
        fields["name"] = args.name
    if args.location_id is not None:
        fields["location_id"] = int(args.location_id)
    if args.opponent_id is not None:
        fields["opponent_id"] = int(args.opponent_id)
    if args.notes is not None:
        fields["notes"] = args.notes
    if args.is_canceled is not None:
        fields["is_canceled"] = args.is_canceled
    if args.points_for is not None:
        fields["points_for_team"] = args.points_for
    if args.points_against is not None:
        fields["points_for_opponent"] = args.points_against
    if args.notify:
        fields["notify_team"] = True
    if args.raw_json:
        fields.update(json.loads(args.raw_json))
    if not fields:
        sys.exit("Nothing to update. Pass at least one field flag.")
    res = api_request("PUT", f"/events/{args.event_id}", payload=build_cj_template(fields))
    items = [parse_cj_item(i) for i in res.get("collection", {}).get("items", [])]
    print(json.dumps(items, indent=2))


def cmd_delete_event(args):
    api_request("DELETE", f"/events/{args.event_id}")
    print(f"Deleted event {args.event_id}")


def cmd_raw(args):
    payload = json.loads(args.data) if args.data else None
    res = api_request(args.method.upper(), args.path, payload=payload)
    print(json.dumps(res, indent=2))


def main():
    p = argparse.ArgumentParser(description="Portable TeamSnap API v3 CLI")
    sub = p.add_subparsers(dest="cmd", required=True)

    sub.add_parser("me").set_defaults(func=cmd_me)

    ev = sub.add_parser("events")
    ev.add_argument("--team-id")
    ev.add_argument("--started-after")
    ev.add_argument("--started-before")
    ev.add_argument("--json", action="store_true")
    ev.set_defaults(func=cmd_events)

    loc = sub.add_parser("locations")
    loc.add_argument("--team-id")
    loc.add_argument("--json", action="store_true")
    loc.set_defaults(func=cmd_locations)

    opp = sub.add_parser("opponents")
    opp.add_argument("--team-id")
    opp.add_argument("--json", action="store_true")
    opp.set_defaults(func=cmd_opponents)

    mem = sub.add_parser("members")
    mem.add_argument("--team-id")
    mem.add_argument("--json", action="store_true")
    mem.set_defaults(func=cmd_members)

    ce = sub.add_parser("create-event")
    ce.add_argument("--team-id")
    ce.add_argument("--start", required=True, help="ISO-8601 start timestamp")
    ce.add_argument("--end", help="ISO-8601 end timestamp")
    ce.add_argument("--name", help="Event name (for non-game events)")
    ce.add_argument("--is-game", action="store_true")
    ce.add_argument("--location-id")
    ce.add_argument("--opponent-id")
    ce.add_argument("--home-away", choices=["h", "a", "n"])
    ce.add_argument("--notes")
    ce.add_argument("--notify", action="store_true")
    ce.set_defaults(func=cmd_create_event)

    ue = sub.add_parser("update-event")
    ue.add_argument("event_id")
    ue.add_argument("--start")
    ue.add_argument("--end")
    ue.add_argument("--name")
    ue.add_argument("--location-id")
    ue.add_argument("--opponent-id")
    ue.add_argument("--notes")
    ue.add_argument("--is-canceled", type=lambda s: s.lower() == "true")
    ue.add_argument("--points-for", type=int)
    ue.add_argument("--points-against", type=int)
    ue.add_argument("--notify", action="store_true")
    ue.add_argument("--raw-json", help="Extra JSON dict of fields")
    ue.set_defaults(func=cmd_update_event)

    de = sub.add_parser("delete-event")
    de.add_argument("event_id")
    de.set_defaults(func=cmd_delete_event)

    raw = sub.add_parser("raw")
    raw.add_argument("method")
    raw.add_argument("path")
    raw.add_argument("--data")
    raw.set_defaults(func=cmd_raw)

    args = p.parse_args()
    args.func(args)


if __name__ == "__main__":
    main()
