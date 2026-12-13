// ============================================================================
// GAME DETAIL — main info + team box score + roster RSVP
// ============================================================================

const RSVP_ORDER = { in: 0, none: 1, out: 2 };
const RSVP_LABEL = { in: "IN", out: "OUT", none: "NO REPLY" };

document.addEventListener("DOMContentLoaded", async () => {
  const [schedule, roster, rsvp, stats] = await Promise.all([
    loadJSON("data/schedule.json"),
    loadJSON("data/roster.json"),
    loadJSON("data/rsvp-sample.json"),
    loadJSON("data/sample-stats.json")
  ]);

  const games = schedule.games.filter((g) => !g.canceled).sort((a, b) => new Date(a.start) - new Date(b.start));
  const id = new URLSearchParams(location.search).get("id");
  const idx = Math.max(0, games.findIndex((g) => g.id === id));
  const game = games[idx];

  renderHeader(game, idx, games.length);
  renderBoxScore(stats.games.find((g) => g.gameId === game.id));
  renderRsvp(roster.players, rsvp.games[game.id] || {});
  renderPager(games, idx);
});

function renderHeader(game, idx, total) {
  document.title = `vs. ${game.opponent} — Alcott Wildcats`;
  document.getElementById("gameEyebrow").textContent = `GAME ${idx + 1} OF ${total}`;
  document.getElementById("gameCountdown").textContent = new Date(game.end) < new Date() ? "FINAL" : formatCountdown(game.start);
  document.getElementById("gameHeading").innerHTML =
    `ALCOTT <span class="vs-word">VS.</span> <span class="opp-name">${escapeHTML(game.opponent)}</span>`;
  document.getElementById("gameDate").textContent = fmtDate(game.start, { weekday: "short", month: "short", day: "numeric", year: "numeric" });
  document.getElementById("gameTime").textContent = fmtTime(game.start);
  document.getElementById("gameArrival").textContent = `Arrive ${fmtTime(game.arrival)}`;
  document.getElementById("gameLocation").textContent = game.location;
  document.getElementById("gameLocationLink").href = game.mapsUrl;
}

function renderBoxScore(gameStats) {
  if (!gameStats) return;
  const t = sumLines(gameStats.players);
  const rebHit = t.reb >= 20;
  const tovHit = t.tov < 10;
  const items = [
    { label: "REBOUNDS", value: t.reb, note: rebHit ? "✓ GOAL 20+" : "GOAL 20+", cls: rebHit ? "hit" : "miss" },
    { label: "TURNOVERS", value: t.tov, note: tovHit ? "✓ UNDER 10" : "GOAL UNDER 10", cls: tovHit ? "hit" : "miss" },
    { label: "ASSISTS", value: t.ast, note: "TEAM" },
    { label: "STEALS", value: t.stl, note: "TEAM" },
    { label: "PUTBACKS", value: t.putbacks, note: "TEAM" },
    { label: "SCORE", value: `${t.pts}–${gameStats.oppPts}`, note: t.pts > gameStats.oppPts ? "WIN" : "LOSS" }
  ];
  document.getElementById("boxGrid").innerHTML = items.map((i) => `
    <div class="box-stat ${i.cls ? `box-stat--${i.cls}` : ""}">
      <span>${i.label}</span><strong>${i.value}</strong><em>${i.note}</em>
    </div>`).join("");
  document.getElementById("boxStrip").classList.remove("is-hidden");
}

function renderRsvp(players, statusMap) {
  const rows = players
    .map((p) => ({ ...p, status: statusMap[p.id] || "none" }))
    .sort((a, b) => RSVP_ORDER[a.status] - RSVP_ORDER[b.status] || a.number - b.number);

  const counts = { in: 0, out: 0, none: 0 };
  rows.forEach((r) => counts[r.status]++);
  document.getElementById("countIn").textContent = counts.in;
  document.getElementById("countOut").textContent = counts.out;
  document.getElementById("countNone").textContent = counts.none;
  ["in", "out", "none"].forEach((k) => {
    document.getElementById(`bar${k[0].toUpperCase()}${k.slice(1)}`).style.flex = `${counts[k]} 0 0`;
  });

  document.getElementById("rsvpList").innerHTML = rows.map((r) => `
    <li class="rsvp-row rsvp-row--${r.status}">
      <span class="rsvp-row__num">#${r.number}</span>
      <span class="rsvp-row__name">${escapeHTML(publicName(r))}</span>
      <span class="rsvp-pill rsvp-pill--${r.status}">${RSVP_LABEL[r.status]}</span>
    </li>`).join("");
}

function renderPager(games, idx) {
  const prev = document.getElementById("prevGame");
  const next = document.getElementById("nextGame");
  if (idx > 0) {
    const g = games[idx - 1];
    prev.href = `game.html?id=${g.id}`;
    prev.innerHTML = `<small>‹ PREVIOUS GAME</small>vs. ${escapeHTML(g.opponent)}`;
  } else prev.remove();
  if (idx < games.length - 1) {
    const g = games[idx + 1];
    next.href = `game.html?id=${g.id}`;
    next.innerHTML = `<small>NEXT GAME ›</small>vs. ${escapeHTML(g.opponent)}`;
  } else next.remove();
}
