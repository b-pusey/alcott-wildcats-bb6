// ============================================================================
// GAME DAY ARENA — Split-screen Alcott vs Opponent + Roster RSVP + Team Box Score
// ============================================================================

const RSVP_ORDER = { in: 0, maybe: 1, none: 2, out: 3 };
const RSVP_LABEL = { in: "IN", maybe: "MAYBE", out: "OUT", none: "NO REPLY" };

document.addEventListener("DOMContentLoaded", async () => {
  const [schedule, roster, rsvp, stats, standings] = await Promise.all([
    loadJSON("data/schedule.json"),
    loadJSON("data/roster.json"),
    loadJSON("data/rsvp.json").catch(() => ({ games: {} })),
    loadJSON("data/sample-stats.json").catch(() => ({ games: [] })),
    loadJSON("data/standings.json").catch(() => ({ teams: {} }))
  ]);

  const games = schedule.games
    .filter((g) => !g.canceled)
    .sort((a, b) => (a.isTbc || !a.start ? Infinity : new Date(a.start)) - (b.isTbc || !b.start ? Infinity : new Date(b.start)));
  const id = new URLSearchParams(location.search).get("id");
  const idx = Math.max(0, games.findIndex((g) => g.id === id));
  const game = games[idx];
  // Dev Game Day matches Live (real schedule/score data only — no mock sample stats)
  const gameStats = null;
  const rsvpMap = (rsvp.games && rsvp.games[game.id]) || {};

  // Link directly to TeamSnap Availability so parents can RSVP in 1 tap
  const tsLink = document.querySelector(".deck-panel a[href*='teamsnap.com']");
  if (tsLink) {
    tsLink.href = "https://go.teamsnap.com/10827998/availability";
  }

  // Link dev-only Stat Sheet button directly to this game
  const ssLink = document.getElementById("statSheetLink");
  if (ssLink) {
    const ssUrl = new URL("stat-sheet.html", location.href);
    ssUrl.searchParams.set("id", game.id);
    if (new URLSearchParams(location.search).get("preview") === "1") {
      ssUrl.searchParams.set("preview", "1");
    }
    ssLink.href = ssUrl.pathname.split("/").pop() + ssUrl.search;
  }

  renderMatchup(game, idx, games.length, gameStats, standings.teams || {});
  renderLineScore(game);
  renderRsvp(roster.players, rsvpMap);
  renderBoxScore(gameStats, game);
  renderPager(games, idx);
});

function renderMatchup(game, idx, total, gameStats, standings) {
  const opp = getOpponentMeta(game.opponent);
  const oppRec = standings[opp.school]?.record || "0-0";
  const alcottRec = standings.Alcott?.record || "0-0";
  const body = document.getElementById("gameBody");
  body.style.setProperty("--opp-primary", opp.primary);
  body.style.setProperty("--opp-dark", opp.dark);
  body.style.setProperty("--opp-accent", opp.accent);
  body.style.setProperty("--opp-glow", opp.glow);

  const isTbc = Boolean(game.isTbc || !game.start);
  document.title = `Alcott vs. ${opp.school} ${opp.mascot} — ${game.isScrimmage ? "Scrimmage" : `Game ${idx + 1}`}`;
  document.getElementById("gameHeading").textContent = `Alcott Wildcats vs. ${opp.school} ${opp.mascot}`;
  document.getElementById("gameEyebrow").textContent = game.isScrimmage ? "SCRIMMAGE" : `GAME ${idx + 1} / ${total}`;
  document.getElementById("gameDate").textContent = isTbc
    ? (game.dateLabel || "Date TBC")
    : fmtDate(game.start, {
      weekday: "short",
      month: "short",
      day: "numeric"
    });
  document.getElementById("gameTime").textContent = isTbc ? (game.timeLabel || "Time TBC") : fmtTime(game.start);
  document.getElementById("gameArrival").textContent = !isTbc && game.arrival ? `(Arrive ${fmtTime(game.arrival)})` : "";
  document.getElementById("gameLocation").textContent = game.location;
  document.getElementById("gameLocationLink").href = game.mapsUrl;

  document.querySelector(".faceoff-team--alcott .team-title-block__mascot").textContent = `WILDCATS (${alcottRec})`;
  document.getElementById("oppSchool").textContent = opp.school.toUpperCase();
  document.getElementById("oppMascotName").textContent = game.isScrimmage
    ? `${opp.mascot.toUpperCase()} · SCRIMMAGE`
    : `${opp.mascot.toUpperCase()} (${oppRec})`;
  document.getElementById("oppMascotArt").innerHTML = renderMascotSVG(opp);
  document.getElementById("oppBgWatermark").innerHTML = renderMascotSVG(opp);

  const statusEl = document.getElementById("gameCountdown");
  const aScore = document.getElementById("alcottScore");
  const oScore = document.getElementById("oppScore");
  const hasRealScore = game.scoreFor !== null && game.scoreAgainst !== null;

  if (gameStats || hasRealScore) {
    const aPts = hasRealScore ? game.scoreFor : sumLines(gameStats.players).pts;
    const oPts = hasRealScore ? game.scoreAgainst : gameStats.oppPts;
    const won = aPts > oPts;
    statusEl.textContent = won ? "FINAL · WIN" : "FINAL";
    aScore.textContent = aPts;
    oScore.textContent = oPts;
    aScore.classList.remove("is-hidden");
    oScore.classList.remove("is-hidden");
    aScore.classList.toggle("is-winner", won);
    oScore.classList.toggle("is-winner", !won && oPts > aPts);
  } else {
    statusEl.textContent = isTbc ? "DATE & TIME TBC" : formatCountdown(game.start);
    aScore.textContent = "0";
    oScore.textContent = "0";
    aScore.classList.remove("is-hidden", "is-winner");
    oScore.classList.remove("is-hidden", "is-winner");
  }
}

function renderLineScore(game) {
  const tbody = document.getElementById("lineScoreBody");
  if (!tbody) return;
  const opp = getOpponentMeta(game.opponent);
  const hasScore = game.scoreFor !== null && game.scoreAgainst !== null;
  const aH1 = game.halves?.alcott?.[0] ?? "—";
  const aH2 = game.halves?.alcott?.[1] ?? "—";
  const oH1 = game.halves?.opp?.[0] ?? "—";
  const oH2 = game.halves?.opp?.[1] ?? "—";
  const aFinal = hasScore ? game.scoreFor : "—";
  const oFinal = hasScore ? game.scoreAgainst : "—";
  const aWon = hasScore && game.scoreFor > game.scoreAgainst;
  const oWon = hasScore && game.scoreAgainst > game.scoreFor;

  tbody.innerHTML = `
    <tr>
      <td class="ls-team">ALCOTT</td>
      <td class="ls-num">${aH1}</td>
      <td class="ls-num">${aH2}</td>
      <td class="ls-final ${aWon ? "is-winner" : ""}">${aFinal}</td>
    </tr>
    <tr>
      <td class="ls-team">${escapeHTML(opp.school.toUpperCase())}</td>
      <td class="ls-num">${oH1}</td>
      <td class="ls-num">${oH2}</td>
      <td class="ls-final ${oWon ? "is-winner" : ""}">${oFinal}</td>
    </tr>`;
}

function renderRsvp(players, statusMap) {
  const rows = players
    .map((p) => ({ ...p, status: statusMap[p.id] || "none" }))
    .sort((a, b) => RSVP_ORDER[a.status] - RSVP_ORDER[b.status] || a.number - b.number);

  const counts = { in: 0, out: 0, none: 0 };
  rows.forEach((r) => {
    if (r.status === "in") counts.in++;
    else if (r.status === "out") counts.out++;
    else counts.none++;
  });
  document.getElementById("countIn").textContent = counts.in;
  document.getElementById("countOut").textContent = counts.out;
  document.getElementById("countNone").textContent = counts.none;
  ["in", "out", "none"].forEach((k) => {
    document.getElementById(`bar${k[0].toUpperCase()}${k.slice(1)}`).style.flex = `${counts[k]} 0 0`;
  });

  document.getElementById("rsvpList").innerHTML = rows
    .map(
      (r) => `
    <li class="rsvp-row rsvp-row--${r.status}">
      <span class="rsvp-row__num">#${r.number}</span>
      <span class="rsvp-row__name">${escapeHTML(publicName(r))}</span>
      <span class="rsvp-pill rsvp-pill--${r.status}">${RSVP_LABEL[r.status]}</span>
    </li>`
    )
    .join("");
}

function renderBoxScore(gameStats, game) {
  const titleEl = document.getElementById("boxTitle");
  const grid = document.getElementById("boxGrid");

  titleEl.textContent = "TEAM STATS";

  if (!gameStats) {
    const items = [
      { label: "REBOUNDS", value: 0, note: "GOAL 20+" },
      { label: "TURNOVERS", value: 0, note: "GOAL <10" },
      { label: "ASSISTS", value: 0, note: "GOAL 10+" },
      { label: "STEALS", value: 0, note: "GOAL 10+" },
      { label: "PUTBACKS", value: 0, note: "GOAL 8+" },
      { label: "FG%", value: "0%", note: "0-0" }
    ];
    grid.innerHTML = items
      .map(
        (i) => `
      <div class="box-stat">
        <span>${i.label}</span><strong>${i.value}</strong><em>${i.note}</em>
      </div>`
      )
      .join("");
    return;
  }

  const t = sumLines(gameStats.players);
  const rebHit = t.reb >= 20;
  const tovHit = t.tov < 10;
  const items = [
    { label: "REBOUNDS", value: t.reb, note: rebHit ? "✓ GOAL 20+" : "GOAL 20+", cls: rebHit ? "hit" : "miss" },
    { label: "TURNOVERS", value: t.tov, note: tovHit ? "✓ UNDER 10" : "GOAL <10", cls: tovHit ? "hit" : "miss" },
    { label: "ASSISTS", value: t.ast, note: "TEAM" },
    { label: "STEALS", value: t.stl, note: "TEAM" },
    { label: "PUTBACKS", value: t.putbacks, note: "TEAM" },
    { label: "FG%", value: `${pct(t.fgm, t.fga).toFixed(0)}%`, note: `${t.fgm}-${t.fga}` }
  ];

  grid.innerHTML = items
    .map(
      (i) => `
    <div class="box-stat ${i.cls ? `box-stat--${i.cls}` : ""}">
      <span>${i.label}</span><strong>${i.value}</strong><em>${i.note}</em>
    </div>`
    )
    .join("");
}

function renderPager(games, idx) {
  const prev = document.getElementById("prevGame");
  const next = document.getElementById("nextGame");
  if (idx > 0) {
    prev.href = `game.html?id=${games[idx - 1].id}`;
    prev.title = `vs. ${games[idx - 1].opponent}`;
  } else {
    prev.classList.add("is-disabled");
    prev.removeAttribute("href");
  }
  if (idx < games.length - 1) {
    next.href = `game.html?id=${games[idx + 1].id}`;
    next.title = `vs. ${games[idx + 1].opponent}`;
  } else {
    next.classList.add("is-disabled");
    next.removeAttribute("href");
  }
}

function wireMotionToggle() {
  const btn = document.getElementById("btnPauseMascots");
  const stage = document.getElementById("gameStage");
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    btn.hidden = true;
    return;
  }
  let paused = false;
  btn.addEventListener("click", () => {
    paused = !paused;
    stage.classList.toggle("is-paused", paused);
    btn.textContent = paused ? "Play" : "Pause";
  });
}
