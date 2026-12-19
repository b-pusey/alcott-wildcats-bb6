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
  const tovAvg = avgOf(games, (g) => g.tov);
  const ptsAvg = avgOf(games, (g) => g.pts);
  const astAvg = avgOf(games, (g) => g.ast);
  const stlAvg = avgOf(games, (g) => g.stl);
  const putAvg = avgOf(games, (g) => g.putbacks);
  const fgPct = pct(season.fgm, season.fga);
  const ftPct = pct(season.ftm, season.fta);

  // Turnovers: lower is better (<10 is goal; 7 or less = full green, 16+ = full red)
  const tovProgress = tovAvg < 10
    ? 0.92 + Math.min(0.08, ((10 - tovAvg) / 4) * 0.08)
    : Math.max(0, 0.72 - ((tovAvg - 10) / 8) * 0.72);

  const goalTiles = [
    {
      label: "REBOUNDS",
      icon: "assets/stat-icons/rebounds.png",
      val: rebAvg.toFixed(1),
      goal: "20+",
      met: rebAvg >= 20,
      hue: goalHue(rebAvg / 20)
    },
    {
      label: "TURNOVERS",
      icon: "assets/stat-icons/turnovers.png",
      val: tovAvg.toFixed(1),
      goal: "<10",
      met: tovAvg < 10,
      hue: goalHue(tovProgress)
    },
    {
      label: "POINTS",
      icon: "assets/stat-icons/points.png",
      val: ptsAvg.toFixed(1),
      goal: "30+",
      met: ptsAvg >= 30,
      hue: goalHue(ptsAvg / 30)
    },
    {
      label: "ASSISTS",
      icon: "assets/stat-icons/assists.png",
      val: astAvg.toFixed(1),
      goal: "16+",
      met: astAvg >= 16,
      hue: goalHue(astAvg / 16)
    },
    {
      label: "STEALS",
      icon: "assets/stat-icons/steals.png",
      val: stlAvg.toFixed(1),
      goal: "10+",
      met: stlAvg >= 10,
      hue: goalHue(stlAvg / 10)
    },
    {
      label: "PUTBACKS",
      icon: "assets/stat-icons/putbacks.png",
      val: putAvg.toFixed(1),
      goal: "8+",
      met: putAvg >= 8,
      hue: goalHue(putAvg / 8)
    },
    {
      label: "FIELD GOAL %",
      icon: "assets/stat-icons/fg.png",
      val: `${fgPct.toFixed(0)}%`,
      goal: "25%+",
      met: fgPct >= 25,
      hue: goalHue(fgPct / 25)
    },
    {
      label: "FREE THROW %",
      icon: "assets/stat-icons/ft.png",
      val: `${ftPct.toFixed(0)}%`,
      goal: "45%+",
      met: ftPct >= 45,
      hue: goalHue(ftPct / 45)
    }
  ];

  const trackedTiles = [
    { label: "POINTS IN PAINT", icon: "assets/stat-icons/paint.png", val: avgOf(games, (g) => g.pip).toFixed(1), valLabel: "AVG", wide: true }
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
    <article class="stat-tile ${isGoal ? "stat-tile--goal" : ""} ${t.wide ? "stat-tile--wide" : ""}"${isGoal ? ` style="--tile-h:${t.hue}"` : ""}>
      <div class="stat-tile__head">
        <img src="${t.icon}" alt="" class="stat-tile__icon" width="60" height="60" loading="lazy">
        <h2 class="stat-tile__name">${t.label}</h2>
      </div>
      ${isGoal ? `
        <div class="stat-tile__nums">
          <div class="stat-metric">
            <span class="stat-metric__label">AVG</span>
            <strong class="stat-metric__val">${t.val}</strong>
          </div>
          <span class="stat-divider" aria-hidden="true"></span>
          <div class="stat-metric stat-metric--goal">
            <span class="stat-metric__label">GOAL</span>
            <strong class="stat-metric__val">${t.goal}</strong>
          </div>
        </div>
      ` : `
        <div class="stat-tile__nums stat-tile__nums--single">
          <div class="stat-metric">
            <span class="stat-metric__label">${t.valLabel}</span>
            <strong class="stat-metric__val">${t.val}</strong>
          </div>
        </div>
      `}
    </article>`;

  document.getElementById("allStatsGrid").innerHTML =
    goalTiles.map((t) => renderTile(t, true)).join("") +
    trackedTiles.map((t) => renderTile(t, false)).join("");
});
