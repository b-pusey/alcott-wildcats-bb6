// ============================================================================
// TEAM STATS — UNIFORM-HEIGHT HEAT-SHADED AVERAGES (GREEN → YELLOW → ORANGE → RED)
// ============================================================================

function avgOf(games, getter) {
  return games.length ? games.reduce((s, g) => s + getter(g), 0) / games.length : 0;
}

// Smoothly map progress (0 = far from goal, 1 = goal met) to Red (4°) -> Orange (28°) -> Yellow (50°) -> Green (148°)
function goalHue(progress) {
  const p = Math.max(0, Math.min(1, progress));
  if (p < 0.5) {
    // 0.0 -> 0.5 : Red (4) -> Orange (30)
    return Math.round(4 + (p / 0.5) * 26);
  }
  if (p < 0.85) {
    // 0.5 -> 0.85 : Orange (30) -> Yellow-Gold (54)
    return Math.round(30 + ((p - 0.5) / 0.35) * 24);
  }
  // 0.85 -> 1.0 : Yellow-Gold (54) -> Emerald Green (148)
  return Math.round(54 + ((p - 0.85) / 0.15) * 94);
}

document.addEventListener("DOMContentLoaded", async () => {
  const stats = await loadJSON("data/sample-stats.json");
  const games = teamGameTotals(stats);
  const season = sumLines(stats.games.flatMap((g) => g.players));

  const rebAvg = avgOf(games, (g) => g.reb);
  const orebAvg = avgOf(games, (g) => g.oreb);
  const drebAvg = avgOf(games, (g) => g.dreb);
  const tovAvg = avgOf(games, (g) => g.tov);
  const ptsAvg = avgOf(games, (g) => g.pts);
  const astAvg = avgOf(games, (g) => g.ast);
  const stlAvg = avgOf(games, (g) => g.stl);
  const putAvg = avgOf(games, (g) => g.putbacks);

  // Turnovers: lower is better (<10 is goal; 7 or less = full green, 16+ = full red)
  const tovProgress = tovAvg < 10
    ? 0.92 + Math.min(0.08, ((10 - tovAvg) / 4) * 0.08)
    : Math.max(0, 0.72 - ((tovAvg - 10) / 8) * 0.72);

  const goalTiles = [
    {
      label: "REBOUNDS",
      val: rebAvg.toFixed(1),
      unit: "/G",
      met: rebAvg >= 20,
      hue: goalHue(rebAvg / 20),
      footLeft: `GOAL 20+  ·  OFF ${orebAvg.toFixed(1)} / DEF ${drebAvg.toFixed(1)}`,
      footRight: rebAvg >= 20 ? `✓ +${(rebAvg - 20).toFixed(1)} ABOVE` : `${(20 - rebAvg).toFixed(1)} TO GOAL`
    },
    {
      label: "TURNOVERS",
      val: tovAvg.toFixed(1),
      unit: "/G",
      met: tovAvg < 10,
      hue: goalHue(tovProgress),
      footLeft: "GOAL <10",
      footRight: tovAvg < 10 ? `✓ ${(10 - tovAvg).toFixed(1)} UNDER` : `${(tovAvg - 9.9).toFixed(1)} TO CUT`
    },
    {
      label: "POINTS",
      val: ptsAvg.toFixed(1),
      unit: "/G",
      met: ptsAvg >= 40,
      hue: goalHue(ptsAvg / 40),
      footLeft: "GOAL 40+",
      footRight: ptsAvg >= 40 ? `✓ +${(ptsAvg - 40).toFixed(1)} ABOVE` : `${(40 - ptsAvg).toFixed(1)} TO GOAL`
    },
    {
      label: "ASSISTS",
      val: astAvg.toFixed(1),
      unit: "/G",
      met: astAvg >= 16,
      hue: goalHue(astAvg / 16),
      footLeft: "GOAL 16+",
      footRight: astAvg >= 16 ? `✓ +${(astAvg - 16).toFixed(1)} ABOVE` : `${(16 - astAvg).toFixed(1)} TO GOAL`
    },
    {
      label: "STEALS",
      val: stlAvg.toFixed(1),
      unit: "/G",
      met: stlAvg >= 10,
      hue: goalHue(stlAvg / 10),
      footLeft: "GOAL 10+",
      footRight: stlAvg >= 10 ? `✓ +${(stlAvg - 10).toFixed(1)} ABOVE` : `${(10 - stlAvg).toFixed(1)} TO GOAL`
    },
    {
      label: "PUTBACKS",
      val: putAvg.toFixed(1),
      unit: "/G",
      met: putAvg >= 8,
      hue: goalHue(putAvg / 8),
      footLeft: "GOAL 8+",
      footRight: putAvg >= 8 ? `✓ +${(putAvg - 8).toFixed(1)} ABOVE` : `${(8 - putAvg).toFixed(1)} TO GOAL`
    }
  ];

  const trackedTiles = [
    { label: "POINTS IN PAINT", val: avgOf(games, (g) => g.pip).toFixed(1), unit: "/G", footLeft: "PER GAME AVG", footRight: "" },
    { label: "FIELD GOAL %", val: `${pct(season.fgm, season.fga).toFixed(0)}%`, unit: "", footLeft: `${season.fgm}–${season.fga} FG`, footRight: "SEASON" },
    { label: "FREE THROW %", val: `${pct(season.ftm, season.fta).toFixed(0)}%`, unit: "", footLeft: `${season.ftm}–${season.fta} FT`, footRight: "SEASON" },
    { label: "FOULS", val: avgOf(games, (g) => g.fouls).toFixed(1), unit: "/G", footLeft: "PER GAME AVG", footRight: "" }
  ];

  // Top bar
  const wins = games.filter((g) => g.pts > g.oppPts).length;
  document.getElementById("chipRecord").textContent = `${wins}–${games.length - wins}`;
  const hitCount = goalTiles.filter((t) => t.met).length;
  document.getElementById("goalsHitCount").textContent = `${hitCount} / ${goalTiles.length}`;
  document.getElementById("goalsPips").innerHTML = goalTiles
    .map((t) => `<span class="goal-pip ${t.met ? "is-hit" : ""}" title="${t.label}"></span>`)
    .join("");

  const renderTile = (t, isGoal) => `
    <article class="stat-tile ${isGoal ? "stat-tile--goal" : ""}"${isGoal ? ` style="--tile-h:${t.hue}"` : ""}>
      <h2 class="stat-tile__name">${t.label}</h2>
      <div class="stat-tile__val-wrap">
        <strong class="stat-tile__val">${t.val}</strong>${t.unit ? `<span class="stat-tile__unit">${t.unit}</span>` : ""}
      </div>
      <footer class="stat-tile__foot">
        <span>${t.footLeft}</span>
        ${t.footRight ? `<span class="stat-tile__delta">${t.footRight}</span>` : ""}
      </footer>
    </article>`;

  document.getElementById("allStatsGrid").innerHTML =
    goalTiles.map((t) => renderTile(t, true)).join("") +
    trackedTiles.map((t) => renderTile(t, false)).join("");
});
