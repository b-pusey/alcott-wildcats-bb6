#!/usr/bin/env python3
"""Generate SAMPLE (mock) roster, stats, and RSVP data for the dev mockup.

Player box-score lines are generated first and team totals are always derived
from them, so team and player numbers stay consistent. Re-run any time:

    python3 tools/generate_sample_data.py

Replace with real data once the season tips off (Jan 6, 2027).
"""
import json
import random
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
rng = random.Random(33)

# Jersey numbers are PLACEHOLDERS (jersey # column in the playbook doc is blank).
ROSTER = [
    ("adrian-broderick", "Adrian", "Broderick", 1, "Wing", 1.0, 1.0, 1.0),
    ("aiden-rachitsky", "Aiden", "Rachitsky", 2, "Shooter", 0.8, 1.1, 2.6),
    ("andrey-bozhilov", "Andrey", "Bozhilov", 3, "Wing", 1.0, 1.0, 0.9),
    ("athan-toulis", "Athan", "Toulis", 4, "Guard", 0.8, 1.2, 1.1),
    ("charles-mickelsen", "Charles", "Mickelsen", 5, "Forward", 1.3, 0.9, 0.6),
    ("charlie-omalley", "Charlie", "O'Malley", 6, "Big", 2.4, 1.1, 0.2),
    ("guy-van-swearingen", "Guy", "Van Swearingen", 7, "Wing", 1.0, 0.9, 0.9),
    ("mason-thessin", "Mason", "Thessin", 8, "Guard", 0.8, 1.1, 1.2),
    ("miles-weinstock", "Miles", "Weinstock", 9, "Forward", 1.3, 0.9, 0.7),
    ("theo-schroeder", "Theo", "Schroeder", 10, "Guard", 0.8, 1.0, 1.0),
    ("thomas-pusey", "Thomas", "Pusey", 11, "Wing", 1.0, 1.0, 1.0),
]

# First five scheduled games, used as SAMPLE "played" games for the mockup.
# Third value = sample margin (our points minus theirs).
GAMES = [
    ("377393943", "Hawthorne", -6),
    ("377394222", "Hamilton", 3),
    ("377394375", "Sacred Heart", -2),
    ("377394514", "NPES", 7),
    ("377394573", "RPMS", 9),
]

# Team targets per game: improving rebounds, shrinking turnovers (the story kids should see).
TARGETS = [
    dict(oreb=6, dreb=12, tov=14, ast=7, stl=6, fouls=13, fga=38, tpa=8, fta=10),
    dict(oreb=7, dreb=13, tov=12, ast=9, stl=8, fouls=11, fga=40, tpa=9, fta=8),
    dict(oreb=8, dreb=14, tov=11, ast=10, stl=7, fouls=12, fga=41, tpa=8, fta=12),
    dict(oreb=9, dreb=14, tov=9, ast=12, stl=9, fouls=10, fga=42, tpa=10, fta=9),
    dict(oreb=9, dreb=16, tov=8, ast=13, stl=10, fouls=9, fga=42, tpa=9, fta=11),
]


def allocate(total, weights):
    """Multinomial split of an integer total across players by weight."""
    out = [0] * len(weights)
    s = sum(weights)
    for _ in range(total):
        r = rng.random() * s
        acc = 0
        for i, w in enumerate(weights):
            acc += w
            if r <= acc:
                out[i] += 1
                break
    return out


def binom(n, p):
    return sum(1 for _ in range(n) if rng.random() < p)


def main():
    DATA.mkdir(exist_ok=True)
    roster = [
        {"id": pid, "first": f, "last": l, "number": n, "role": role}
        for pid, f, l, n, role, *_ in ROSTER
    ]
    reb_w = [r[5] for r in ROSTER]
    gen_w = [r[6] for r in ROSTER]
    three_w = [r[7] for r in ROSTER]
    shot_w = [1.0 + 0.3 * (r[7] > 1) + 0.2 * (r[5] > 2) for r in ROSTER]

    games = []
    for (gid, opp, margin), t in zip(GAMES, TARGETS):
        n = len(ROSTER)
        oreb = allocate(t["oreb"], reb_w)
        dreb = allocate(t["dreb"], reb_w)
        ast = allocate(t["ast"], gen_w)
        stl = allocate(t["stl"], gen_w)
        tov = allocate(t["tov"], gen_w)
        fouls = allocate(t["fouls"], reb_w)
        tpa = allocate(t["tpa"], three_w)
        two_a = allocate(t["fga"] - t["tpa"], shot_w)
        fta = allocate(t["fta"], shot_w)
        lines = []
        for i in range(n):
            two_m = binom(two_a[i], 0.36)
            putbacks = min(two_m, binom(oreb[i], 0.35))
            tpm = binom(tpa[i], 0.25)
            ftm = binom(fta[i], 0.58)
            paint_makes = min(two_m, putbacks + binom(two_m - putbacks, 0.6))
            lines.append({
                "playerId": ROSTER[i][0],
                "pts": 2 * two_m + 3 * tpm + ftm,
                "oreb": oreb[i], "dreb": dreb[i],
                "ast": ast[i], "stl": stl[i], "tov": tov[i], "fouls": fouls[i],
                "fgm": two_m + tpm, "fga": two_a[i] + tpa[i],
                "tpm": tpm, "tpa": tpa[i],
                "ftm": ftm, "fta": fta[i],
                "putbacks": putbacks, "pip": 2 * paint_makes,
            })
        our_pts = sum(p["pts"] for p in lines)
        games.append({"gameId": gid, "opponent": opp, "oppPts": max(10, our_pts - margin), "players": lines})

    stats = {
        "sample": True,
        "note": "SAMPLE DATA for the dev mockup. Replace after the Jan 6, 2027 tip-off.",
        "goals": {"reb": 20, "tov": 10},
        "games": games,
    }

    rsvp = {"sample": True, "games": {}}
    sched = json.loads((DATA / "schedule.json").read_text())
    for g in sched["games"]:
        rsvp["games"][g["id"]] = {
            r[0]: rng.choices(["in", "out", "none"], weights=[8, 1.5, 1.5])[0] for r in ROSTER
        }

    (DATA / "roster.json").write_text(json.dumps({"placeholderNumbers": True, "players": roster}, indent=2))
    (DATA / "sample-stats.json").write_text(json.dumps(stats, indent=2))
    (DATA / "rsvp-sample.json").write_text(json.dumps(rsvp, indent=2))

    for g in games:
        tot = {k: sum(p[k] for p in g["players"]) for k in ("pts", "oreb", "dreb", "tov", "ast")}
        print(g["opponent"], tot, "opp", g["oppPts"])


if __name__ == "__main__":
    main()
