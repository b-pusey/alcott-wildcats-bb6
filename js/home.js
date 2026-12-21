// ============================================================================
// HOME — ZERO-SCROLL MATCHUP LAUNCHPAD
// ============================================================================

document.addEventListener("DOMContentLoaded", async () => {
  const statsFile = window.FEATURES?.sampleData ? "data/sample-stats.json" : "data/season-stats.json";
  const [schedule, stats, standings] = await Promise.all([
    loadJSON("data/schedule.json"),
    loadJSON(statsFile).catch(() => null),
    loadJSON("data/standings.json").catch(() => ({ teams: {} }))
  ]);

  const games = schedule.games
    .filter((g) => !g.canceled)
    .sort((a, b) => (a.isTbc || !a.start ? Infinity : new Date(a.start)) - (b.isTbc || !b.start ? Infinity : new Date(b.start)));

  const now = new Date();
  const next = games.find((g) => !g.isTbc && g.end && new Date(g.end) > now)
    || games.find((g) => !g.isTbc && g.start)
    || games[0];
  if (next) renderNextMatchup(next, standings.teams || {});

  const statsMeta = document.getElementById("dockStatsMeta");
  if (statsMeta) {
    if (stats && stats.games && stats.games.length) {
      const totals = teamGameTotals(stats);
      const rebAvg = totals.reduce((s, g) => s + g.reb, 0) / totals.length;
      const tovAvg = totals.reduce((s, g) => s + g.tov, 0) / totals.length;
      statsMeta.textContent =
        `Avg ${rebAvg.toFixed(1)} REB (Goal 20+) · ${tovAvg.toFixed(1)} TO (Goal <10)`;
    } else {
      statsMeta.textContent = "Season Goals · 20+ REB · <10 TO · 30+ PTS";
    }
  }

  const leagueCount = games.filter((g) => !g.isScrimmage).length;
  const scrimmageCount = games.filter((g) => g.isScrimmage).length;
  const countLabel = scrimmageCount
    ? `${leagueCount} Games · ${scrimmageCount} Scrimmage${scrimmageCount === 1 ? "" : "s"}`
    : `${leagueCount} Games`;
  document.getElementById("dockScheduleMeta").textContent =
    `${countLabel} · Full List & Mascot Calendar`;
});

function renderNextMatchup(game, standings) {
  const opp = getOpponentMeta(game.opponent);
  const oppRec = standings[opp.school]?.record || "0-0";
  const alcottRec = standings.Alcott?.record || "0-0";
  const stage = document.getElementById("homeMatchup");
  stage.style.setProperty("--opp-primary", opp.primary);
  stage.style.setProperty("--opp-dark", opp.dark);
  stage.style.setProperty("--opp-accent", opp.accent);
  stage.style.setProperty("--opp-glow", opp.glow);

  const backdrop = document.getElementById("homeBackdrop");
  if (backdrop) {
    backdrop.style.setProperty("--opp-primary", opp.primary);
    backdrop.style.setProperty("--opp-dark", opp.dark);
  }
  const oppWm = document.getElementById("homeBackdropOppWm");
  if (oppWm && opp.img) {
    oppWm.src = opp.img;
  }

  document.querySelector(".stage-pill span:last-child").textContent = game.isScrimmage ? "NEXT · SCRIMMAGE" : "NEXT GAME";
  document.getElementById("homeNextTitle").textContent = `Alcott Wildcats vs. ${opp.school} ${opp.mascot}`;
  document.getElementById("homeCountdown").textContent = formatCountdown(game.start);
  document.getElementById("homeDate").textContent = fmtDate(game.start, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric"
  });
  document.getElementById("homeTime").textContent = fmtTime(game.start);
  document.getElementById("homeArrive").textContent = `Arrive ${fmtTime(game.arrival)}`;
  document.getElementById("homeLocation").textContent = game.location;
  document.getElementById("homeLocationLink").href = game.mapsUrl;
  document.getElementById("homeGameBtn").href = `game.html?id=${game.id}`;

  document.querySelector(".duel-side--alcott .duel-team__mascot").textContent = `WILDCATS (${alcottRec})`;
  document.getElementById("homeOppSchool").textContent = opp.school.toUpperCase();
  document.getElementById("homeOppMascotName").textContent = game.isScrimmage
    ? `${opp.mascot.toUpperCase()} · SCRIMMAGE`
    : `${opp.mascot.toUpperCase()} (${oppRec})`;
  document.getElementById("homeOppMascot").innerHTML = renderMascotSVG(opp);
  document.getElementById("homeOppWatermark").innerHTML = renderMascotSVG(opp);
}
