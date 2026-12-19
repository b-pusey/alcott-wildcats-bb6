// ============================================================================
// TEAM STATS — PER-GAME AVERAGES VS. GOALS (UNIFIED BROADCAST TILES)
// ============================================================================

function avgOf(games, getter) {
  return games.length ? games.reduce((s, g) => s + getter(g), 0) / games.length : 0;
}

function buildLedSegments(ratio, met) {
  const total = 12;
  const lit = Math.min(total, Math.max(ratio > 0 ? 1 : 0, Math.round(ratio * total)));
  const isClose = !met && ratio >= 0.8;
  let html = "";
  for (let i = 0; i < total; i++) {
    const cls = ["led-seg"];
    if (i < lit) cls.push(met ? "is-lit-met" : isClose ? "is-lit-gold" : "is-lit");
    html += `<span class="${cls.join(" ")}"></span>`;
  }
  return html;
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

  const tiles = [
    {
      label: "REBOUNDS",
      val: rebAvg,
      goal: 20,
      goalText: "GOAL 20+",
      met: rebAvg >= 20,
      ratio: Math.min(1, rebAvg / 20),
      delta: rebAvg >= 20 ? `✓ +${(rebAvg - 20).toFixed(1)} ABOVE` : `${(20 - rebAvg).toFixed(1)} TO GOAL`,
      subLeft: `OFF <strong>${orebAvg.toFixed(1)}</strong> · DEF <strong>${drebAvg.toFixed(1)}</strong>`,
      subRight: `${Math.min(100, Math.round((rebAvg / 20) * 100))}%`
    },
    {
      label: "TURNOVERS",
      val: tovAvg,
      goal: 10,
      isLowerBetter: true,
      goalText: "GOAL <10",
      met: tovAvg < 10,
      ratio: Math.min(1, tovAvg / 18),
      delta: tovAvg < 10 ? `✓ ${(10 - tovAvg).toFixed(1)} UNDER` : `${(tovAvg - 9.9).toFixed(1)} TO CUT`,
      subLeft: "SAFE ZONE (0–9)",
      subRight: "LIMIT 10"
    },
    {
      label: "POINTS",
      val: ptsAvg,
      goal: 40,
      goalText: "GOAL 40+",
      met: ptsAvg >= 40,
      ratio: Math.min(1, ptsAvg / 40),
      delta: ptsAvg >= 40 ? `✓ +${(ptsAvg - 40).toFixed(1)} ABOVE` : `${(40 - ptsAvg).toFixed(1)} TO GOAL`,
      subLeft: "PER GAME AVG",
      subRight: `${Math.min(100, Math.round((ptsAvg / 40) * 100))}%`
    },
    {
      label: "ASSISTS",
      val: astAvg,
      goal: 16,
      goalText: "GOAL 16+",
      met: astAvg >= 16,
      ratio: Math.min(1, astAvg / 16),
      delta: astAvg >= 16 ? `✓ +${(astAvg - 16).toFixed(1)} ABOVE` : `${(16 - astAvg).toFixed(1)} TO GOAL`,
      subLeft: "PER GAME AVG",
      subRight: `${Math.min(100, Math.round((astAvg / 16) * 100))}%`
    },
    {
      label: "STEALS",
      val: stlAvg,
      goal: 10,
      goalText: "GOAL 10+",
      met: stlAvg >= 10,
      ratio: Math.min(1, stlAvg / 10),
      delta: stlAvg >= 10 ? `✓ +${(stlAvg - 10).toFixed(1)} ABOVE` : `${(10 - stlAvg).toFixed(1)} TO GOAL`,
      subLeft: "PER GAME AVG",
      subRight: `${Math.min(100, Math.round((stlAvg / 10) * 100))}%`
    },
    {
      label: "PUTBACKS",
      val: putAvg,
      goal: 8,
      goalText: "GOAL 8+",
      met: putAvg >= 8,
      ratio: Math.min(1, putAvg / 8),
      delta: putAvg >= 8 ? `✓ +${(putAvg - 8).toFixed(1)} ABOVE` : `${(8 - putAvg).toFixed(1)} TO GOAL`,
      subLeft: "PER GAME AVG",
      subRight: `${Math.min(100, Math.round((putAvg / 8) * 100))}%`
    }
  ];

  // Top bar
  const wins = games.filter((g) => g.pts > g.oppPts).length;
  document.getElementById("chipRecord").textContent = `${wins}–${games.length - wins}`;
  const hitCount = tiles.filter((t) => t.met).length;
  document.getElementById("goalsHitCount").textContent = `${hitCount} / ${tiles.length}`;
  document.getElementById("goalsPips").innerHTML = tiles
    .map((t) => `<span class="goal-pip ${t.met ? "is-hit" : ""}" title="${t.label}"></span>`)
    .join("");

  // Render 6 unified goal tiles
  document.getElementById("goalTilesGrid").innerHTML = tiles
    .map((t) => {
      const stateCls = t.met
        ? "is-met"
        : t.isLowerBetter
          ? "is-over"
          : t.ratio >= 0.8
            ? "is-close"
            : "";

      const barHtml = t.isLowerBetter
        ? `<div class="tov-track" aria-hidden="true">
             <div class="tov-track__safe"></div>
             <div class="tov-track__fill" style="inline-size:${Math.round(t.ratio * 100)}%"></div>
             <div class="tov-track__limit"></div>
           </div>`
        : `<div class="led-meter" aria-hidden="true">${buildLedSegments(t.ratio, t.met)}</div>`;

      return `
        <article class="stat-tile ${stateCls}">
          <div class="stat-tile__top">
            <h2 class="stat-tile__name">${t.label}</h2>
            <div class="stat-tile__val-wrap">
              <strong class="stat-tile__val">${t.val.toFixed(1)}</strong>
              <span class="stat-tile__unit">/G</span>
            </div>
          </div>

          <div class="stat-tile__bar-wrap">
            ${barHtml}
            <div class="stat-tile__subrow">
              <span>${t.subLeft}</span>
              <span>${t.subRight}</span>
            </div>
          </div>

          <footer class="stat-tile__foot">
            <span>${t.goalText}</span>
            <span class="stat-tile__delta ${stateCls}">${t.delta}</span>
          </footer>
        </article>`;
    })
    .join("");

  // Render 4 secondary tracked averages
  const tracked = [
    { label: "POINTS IN PAINT", val: avgOf(games, (g) => g.pip).toFixed(1), foot: "PER GAME AVG" },
    { label: "FIELD GOAL %", val: `${pct(season.fgm, season.fga).toFixed(0)}%`, foot: `${season.fgm}–${season.fga} FG` },
    { label: "FREE THROW %", val: `${pct(season.ftm, season.fta).toFixed(0)}%`, foot: `${season.ftm}–${season.fta} FT` },
    { label: "FOULS", val: avgOf(games, (g) => g.fouls).toFixed(1), foot: "PER GAME AVG" }
  ];

  document.getElementById("trackedGrid").innerHTML = tracked
    .map(
      (t) => `
      <article class="tracked-tile">
        <h2>${t.label}</h2>
        <strong>${t.val}</strong>
        <em>${t.foot}</em>
      </article>`
    )
    .join("");
});
