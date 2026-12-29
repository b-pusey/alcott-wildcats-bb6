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

function whenAlcottLiveReady(cb) {
  if (window.AlcottLive) {
    cb(window.AlcottLive);
  } else {
    window.addEventListener("alcott-live-ready", () => cb(window.AlcottLive), { once: true });
  }
}

function normalizeCloudGame(doc) {
  if (!doc || !doc.teams?.alcott) return null;
  const a = doc.teams.alcott;
  const o = doc.teams.away || {};
  const fgm = Math.max(0, (a.fg2m || 0) + (a.fg3m || 0));
  const fga = Math.max(0, fgm + (a.fgMiss || 0));
  const ftm = Math.max(0, a.ftm || 0);
  const fta = Math.max(0, ftm + (a.ftMiss || 0));
  const pts = Math.max(0, (a.fg2m || 0) * 2 + (a.fg3m || 0) * 3 + ftm + (a.manualPts || 0));
  const oppPts = Math.max(0, (o.fg2m || 0) * 2 + (o.fg3m || 0) * 3 + (o.ftm || 0) + (o.manualPts || 0));
  const oreb = Math.max(0, a.oreb || 0);
  const dreb = Math.max(0, a.dreb || (oreb === 0 ? a.reb || 0 : 0));
  const hasActivity =
    (Array.isArray(doc.history) && doc.history.length > 0) ||
    Boolean(doc.completedAt) ||
    pts > 0 ||
    oppPts > 0 ||
    fga > 0 ||
    fta > 0 ||
    oreb + dreb > 0;

  if (!hasActivity) return null;

  return {
    gameId: String(doc.gameId || doc.id || ""),
    opponent: doc.opponent || "Opponent",
    oppPts,
    players: [
      {
        pts,
        oreb,
        dreb,
        ast: Math.max(0, a.ast || 0),
        stl: Math.max(0, a.stl || 0),
        tov: Math.max(0, a.tov || 0),
        fouls: 0,
        fgm,
        fga,
        tpm: Math.max(0, a.fg3m || 0),
        tpa: Math.max(0, a.fg3m || 0),
        ftm,
        fta,
        putbacks: Math.max(0, a.putbacks || 0),
        pip: 0
      }
    ]
  };
}

document.addEventListener("DOMContentLoaded", async () => {
  const statsFile = window.FEATURES?.sampleData ? "data/sample-stats.json" : "data/season-stats.json";
  const [baseStats, schedule] = await Promise.all([
    loadJSON(statsFile).catch(() => ({ games: [] })),
    loadJSON("data/schedule.json").catch(() => ({ games: [] }))
  ]);
  const scrimmageIds = new Set(
    (schedule.games || []).filter((g) => g.isScrimmage).map((g) => String(g.id))
  );
  let cloudLiveGames = [];

  const renderTeamStats = () => {
    const baseGames = Array.isArray(baseStats.games) ? baseStats.games : [];
    const mergedMap = new Map();
    baseGames.forEach((g) => {
      if (!scrimmageIds.has(String(g.gameId))) mergedMap.set(String(g.gameId), g);
    });
    cloudLiveGames.forEach((g) => {
      if (!scrimmageIds.has(String(g.gameId))) mergedMap.set(String(g.gameId), g);
    });
    const stats = { games: Array.from(mergedMap.values()) };

    const hasGames = stats.games.length > 0;
    const games = hasGames ? teamGameTotals(stats) : [];
    const season = hasGames ? sumLines(stats.games.flatMap((g) => g.players)) : null;

    const rebAvg = hasGames ? avgOf(games, (g) => g.reb) : 0;
    const tovAvg = hasGames ? avgOf(games, (g) => g.tov) : 0;
    const ptsAvg = hasGames ? avgOf(games, (g) => g.pts) : 0;
    const astAvg = hasGames ? avgOf(games, (g) => g.ast) : 0;
    const stlAvg = hasGames ? avgOf(games, (g) => g.stl) : 0;
    const putAvg = hasGames ? avgOf(games, (g) => g.putbacks) : 0;
    const fgPct = hasGames ? pct(season.fgm, season.fga) : 0;
    const ftPct = hasGames ? pct(season.ftm, season.fta) : 0;

    // Turnovers: lower is better (<10 is goal; 7 or less = full green, 16+ = full red)
    const tovProgress = tovAvg < 10
      ? 0.92 + Math.min(0.08, ((10 - tovAvg) / 4) * 0.08)
      : Math.max(0, 0.72 - ((tovAvg - 10) / 8) * 0.72);

    const goalTiles = [
      {
        label: "REBOUNDS",
        icon: "assets/stat-icons/rebounds.png",
        val: hasGames ? rebAvg.toFixed(1) : "-",
        goal: "20+",
        met: hasGames && rebAvg >= 20,
        hue: goalHue(rebAvg / 20)
      },
      {
        label: "TURNOVERS",
        icon: "assets/stat-icons/turnovers.png",
        val: hasGames ? tovAvg.toFixed(1) : "-",
        goal: "<10",
        met: hasGames && tovAvg < 10,
        hue: goalHue(tovProgress)
      },
      {
        label: "POINTS",
        icon: "assets/stat-icons/points.png",
        val: hasGames ? ptsAvg.toFixed(1) : "-",
        goal: "30+",
        met: hasGames && ptsAvg >= 30,
        hue: goalHue(ptsAvg / 30)
      },
      {
        label: "ASSISTS",
        icon: "assets/stat-icons/assists.png",
        val: hasGames ? astAvg.toFixed(1) : "-",
        goal: "10+",
        met: hasGames && astAvg >= 10,
        hue: goalHue(astAvg / 10)
      },
      {
        label: "STEALS",
        icon: "assets/stat-icons/steals.png",
        val: hasGames ? stlAvg.toFixed(1) : "-",
        goal: "10+",
        met: hasGames && stlAvg >= 10,
        hue: goalHue(stlAvg / 10)
      },
      {
        label: "PUTBACKS",
        icon: "assets/stat-icons/putbacks.png",
        val: hasGames ? putAvg.toFixed(1) : "-",
        goal: "8+",
        met: hasGames && putAvg >= 8,
        hue: goalHue(putAvg / 8)
      },
      {
        label: "FIELD GOAL %",
        icon: "assets/stat-icons/fg.png",
        val: hasGames ? `${fgPct.toFixed(0)}%` : "-",
        goal: "25%+",
        met: hasGames && fgPct >= 25,
        hue: goalHue(fgPct / 25)
      },
      {
        label: "FREE THROW %",
        icon: "assets/stat-icons/ft.png",
        val: hasGames ? `${ftPct.toFixed(0)}%` : "-",
        goal: "45%+",
        met: hasGames && ftPct >= 45,
        hue: goalHue(ftPct / 45)
      }
    ];

    // Top bar
    const wins = games.filter((g) => g.pts > g.oppPts).length;
    document.getElementById("chipRecord").textContent = `${wins}–${games.length - wins}`;
    const hitCount = goalTiles.filter((t) => t.met).length;
    document.getElementById("goalsHitCount").textContent = `${hitCount} / ${goalTiles.length}`;
    document.getElementById("goalsPips").innerHTML = goalTiles
      .map((t) => `<span class="goal-pip ${t.met ? "is-hit" : ""}" title="${t.label}"></span>`)
      .join("");

    const renderTile = (t) => `
      <article class="stat-tile ${hasGames ? "stat-tile--goal" : ""}"${hasGames ? ` style="--tile-h:${t.hue}"` : ""}>
        <img src="${t.icon.replace(".png", "-wm.png")}" alt="" class="stat-tile__wm" aria-hidden="true" loading="lazy">
        <div class="stat-tile__head">
          <img src="${t.icon}" alt="" class="stat-tile__icon" width="60" height="60" loading="lazy">
          <h2 class="stat-tile__name">${t.label}</h2>
        </div>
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
      </article>`;

    document.getElementById("allStatsGrid").innerHTML = goalTiles.map(renderTile).join("");
  };

  renderTeamStats();
  whenAlcottLiveReady((live) => {
    live.subscribeAllGames(
      (docs) => {
        cloudLiveGames = (docs || []).map(normalizeCloudGame).filter(Boolean);
        renderTeamStats();
      },
      () => {
        // Keep base stats if offline
      }
    );
  });
});
