// ============================================================================
// TEAM STATS — CLEAN TEAM AVERAGES (NO HEXAGONS, NO OVR, NO 3-POINTERS)
// ============================================================================

const GOALS = { reb: 20, tov: 10 };
const REDUCED_MOTION = matchMedia("(prefers-reduced-motion: reduce)").matches;

const ATTRIBUTES = [
  { key: "ppg", label: "Points", icon: "🏀", unit: "/ G", tiers: [28, 34, 40, 48], get: (t) => t.pts },
  { key: "ast", label: "Assists", icon: "🤝", unit: "/ G", tiers: [6, 9, 12, 15], get: (t) => t.ast },
  { key: "stl", label: "Steals", icon: "⚡", unit: "/ G", tiers: [5, 7, 9, 12], get: (t) => t.stl },
  { key: "putbacks", label: "Putbacks", icon: "🔁", unit: "/ G", tiers: [2, 3, 5, 7], get: (t) => t.putbacks },
  { key: "pip", label: "Points in Paint", icon: "🎯", unit: "/ G", tiers: [14, 18, 24, 30], get: (t) => t.pip },
  { key: "fgp", label: "Field Goal %", icon: "🔥", unit: "%", pct: true, tiers: [30, 35, 40, 45], get: (t) => pct(t.fgm, t.fga) },
  { key: "ftp", label: "Free Throw %", icon: "🧊", unit: "%", pct: true, tiers: [45, 55, 65, 75], get: (t) => pct(t.ftm, t.fta) },
  { key: "fouls", label: "Fouls", icon: "🛡️", unit: "/ G", lowerIsBetter: true, tiers: [14, 12, 10, 7], get: (t) => t.fouls }
];

const TIER_NAMES = ["rookie", "bronze", "silver", "gold", "hof"];
const TIER_LABELS = { rookie: "Rookie", bronze: "Bronze", silver: "Silver", gold: "Gold", hof: "Hall of Fame" };

function tierFor(value, { tiers, lowerIsBetter }) {
  let level = 0;
  tiers.forEach((t, i) => {
    if (lowerIsBetter ? value <= t : value >= t) level = i + 1;
  });
  return TIER_NAMES[level];
}

function progressFor(value, { tiers, lowerIsBetter }) {
  const [b, , , h] = tiers;
  const p = lowerIsBetter ? (b - value) / (b - h) : (value - b) / (h - b);
  return Math.round(Math.min(100, Math.max(18, 30 + p * 70)));
}

function avgOf(games, getter) {
  return games.length ? games.reduce((s, g) => s + getter(g), 0) / games.length : 0;
}

function seasonValue(attr, games, season) {
  return attr.pct ? attr.get(season) : avgOf(games, attr.get);
}

function countUp(el, value, decimals = 1) {
  const final = value.toFixed(decimals);
  if (REDUCED_MOTION) {
    el.textContent = final;
    return;
  }
  const start = performance.now();
  const dur = 750;
  const tick = (now) => {
    const p = Math.min(1, (now - start) / dur);
    const eased = 1 - Math.pow(1 - p, 3);
    el.textContent = (value * eased).toFixed(decimals);
    if (p < 1) requestAnimationFrame(tick);
    else el.textContent = final;
  };
  requestAnimationFrame(tick);
}

document.addEventListener("DOMContentLoaded", async () => {
  const stats = await loadJSON("data/sample-stats.json");
  const games = teamGameTotals(stats);
  const season = sumLines(stats.games.flatMap((g) => g.players));

  renderTopBar(games, season);
  renderPriorities(games);
  renderAverages(games, season);
});

function renderTopBar(games, season) {
  const wins = games.filter((g) => g.pts > g.oppPts).length;
  const losses = games.length - wins;
  document.getElementById("chipRecord").textContent = `${wins}–${losses}`;

  const goalHits = games.filter((g) => g.reb >= GOALS.reb).length + games.filter((g) => g.tov < GOALS.tov).length;
  const xp = 10 * (season.reb + season.ast + season.stl) + 15 * season.putbacks - 5 * season.tov + 100 * goalHits;
  const levelSize = 500;
  const level = Math.floor(xp / levelSize) + 1;
  const into = xp % levelSize;

  document.getElementById("xpLevel").textContent = `LEVEL ${level}`;
  document.getElementById("xpPoints").textContent = `${xp.toLocaleString()} XP`;
  document.getElementById("xpBar").setAttribute("aria-valuenow", String(Math.round((into / levelSize) * 100)));
  requestAnimationFrame(() => {
    document.getElementById("xpFill").style.inlineSize = `${(into / levelSize) * 100}%`;
  });
}

function renderPriorities(games) {
  const rebAvg = avgOf(games, (g) => g.reb);
  const orebAvg = avgOf(games, (g) => g.oreb);
  const drebAvg = avgOf(games, (g) => g.dreb);
  countUp(document.getElementById("rebAvg"), rebAvg);
  document.getElementById("orebAvg").textContent = orebAvg.toFixed(1);
  document.getElementById("drebAvg").textContent = drebAvg.toFixed(1);
  document.getElementById("rebSplitOff").style.flex = `${orebAvg} 0 0`;
  document.getElementById("rebSplitDef").style.flex = `${drebAvg} 0 0`;

  const rebBadge = document.getElementById("rebGoalBadge");
  if (rebAvg >= GOALS.reb) {
    rebBadge.textContent = "✓ GOAL 20+";
    rebBadge.classList.add("is-met");
  }

  const tovAvg = avgOf(games, (g) => g.tov);
  countUp(document.getElementById("tovAvg"), tovAvg);
  const tovBadge = document.getElementById("tovGoalBadge");
  const tovDelta = document.getElementById("tovDeltaText");
  if (tovAvg < GOALS.tov) {
    tovBadge.textContent = "✓ UNDER 10";
    tovBadge.classList.add("is-met");
    tovDelta.textContent = "ON TARGET · FEWER IS BETTER";
  } else {
    tovDelta.textContent = `${(tovAvg - 9.9).toFixed(1)} TO CUT · FEWER IS BETTER`;
  }
  requestAnimationFrame(() => {
    document.getElementById("tovGaugeFill").style.inlineSize = `${Math.min(100, (tovAvg / 18) * 100)}%`;
  });
}

function renderAverages(games, season) {
  const grid = document.getElementById("attrGrid");
  grid.innerHTML = "";

  ATTRIBUTES.forEach((attr) => {
    const value = seasonValue(attr, games, season);
    const tier = tierFor(value, attr);
    const fillPct = progressFor(value, attr);
    const nextIdx = TIER_NAMES.indexOf(tier);
    const nextTarget = attr.tiers[nextIdx];
    const nextTxt =
      nextTarget !== undefined
        ? `NEXT ${TIER_LABELS[TIER_NAMES[nextIdx + 1]].toUpperCase()}: ${attr.lowerIsBetter ? "≤" : ""}${nextTarget}${attr.pct ? "%" : ""}`
        : "MAX TIER";

    const card = document.createElement("article");
    card.className = `attr-card attr-card--${tier}`;
    card.innerHTML = `
      <div class="attr-card__top">
        <span class="attr-card__label">${attr.label}</span>
        <span class="attr-card__icon" aria-hidden="true">${attr.icon}</span>
      </div>
      <span class="attr-card__value">${attr.pct ? value.toFixed(0) : value.toFixed(1)}<small>${attr.unit}</small></span>
      <div class="attr-card__meter" aria-hidden="true"><span style="--w:${fillPct}%"></span></div>
      <div class="attr-card__foot">
        <span class="tier-chip">${TIER_LABELS[tier]}</span>
        <span>${nextTxt}</span>
      </div>`;
    grid.appendChild(card);
  });
}
