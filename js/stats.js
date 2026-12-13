// ============================================================================
// TEAM STATS — video-game "Team Mode" (team totals only, never individuals)
// ============================================================================

const GOALS = { reb: 20, tov: 10 };
const REDUCED_MOTION = matchMedia("(prefers-reduced-motion: reduce)").matches;

// Tier thresholds per game: [bronze, silver, gold, hall of fame]
const ATTRIBUTES = [
  { key: "ppg", label: "Points / Game", unit: "PPG", tiers: [28, 34, 40, 48], get: (t) => t.pts },
  { key: "ast", label: "Assists", unit: "/ GAME", tiers: [6, 9, 12, 15], get: (t) => t.ast },
  { key: "stl", label: "Steals", unit: "/ GAME", tiers: [5, 7, 9, 12], get: (t) => t.stl },
  { key: "tpm", label: "Three Pointers", unit: "/ GAME", tiers: [1, 2, 3, 5], get: (t) => t.tpm },
  { key: "putbacks", label: "Putbacks", unit: "/ GAME", tiers: [2, 3, 5, 7], get: (t) => t.putbacks },
  { key: "pip", label: "Points in the Paint", unit: "/ GAME", tiers: [14, 18, 24, 30], get: (t) => t.pip },
  { key: "fgp", label: "Field Goal %", unit: "%", pct: true, tiers: [30, 35, 40, 45], get: (t) => pct(t.fgm, t.fga) },
  { key: "ftp", label: "Free Throw %", unit: "%", pct: true, tiers: [45, 55, 65, 75], get: (t) => pct(t.ftm, t.fta) },
  { key: "fouls", label: "Fouls", unit: "/ GAME", lowerIsBetter: true, tiers: [14, 12, 10, 7], get: (t) => t.fouls }
];

const MISSION_TIERS = {
  reb: { tiers: [16, 20, 24, 28] },
  tov: { tiers: [14, 12, 10, 7], lowerIsBetter: true }
};

const TIER_NAMES = ["rookie", "bronze", "silver", "gold", "hof"];
const TIER_LABELS = { rookie: "Rookie", bronze: "Bronze", silver: "Silver", gold: "Gold", hof: "Hall of Fame" };

function tierFor(value, { tiers, lowerIsBetter }) {
  let level = 0;
  tiers.forEach((t, i) => {
    if (lowerIsBetter ? value <= t : value >= t) level = i + 1;
  });
  return TIER_NAMES[level];
}

function ratingFor(value, { tiers, lowerIsBetter }) {
  const [b, , , h] = tiers;
  const progress = lowerIsBetter ? (b - value) / (b - h) : (value - b) / (h - b);
  return Math.round(Math.min(99, Math.max(45, 60 + progress * 39)));
}

function avgOf(games, getter) {
  return games.length ? games.reduce((s, g) => s + getter(g), 0) / games.length : 0;
}

// Season % stats must be computed from totals, not averaged per game.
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
  const dur = 1100;
  const tick = (now) => {
    const p = Math.min(1, (now - start) / dur);
    const eased = 1 - Math.pow(1 - p, 3);
    el.textContent = (value * eased).toFixed(decimals);
    if (p < 1) requestAnimationFrame(tick);
    else el.textContent = final;
  };
  requestAnimationFrame(tick);
}

function shortOpp(name) {
  return name.replace(/[^A-Za-z ]/g, "").split(" ")[0].slice(0, 3).toUpperCase();
}

function longestStreak(flags) {
  let best = 0;
  let cur = 0;
  flags.forEach((f) => {
    cur = f ? cur + 1 : 0;
    best = Math.max(best, cur);
  });
  return best;
}

function currentStreak(flags) {
  let cur = 0;
  for (let i = flags.length - 1; i >= 0 && flags[i]; i--) cur++;
  return cur;
}

document.addEventListener("DOMContentLoaded", async () => {
  const stats = await loadJSON("data/sample-stats.json");
  const games = teamGameTotals(stats);
  const season = sumLines(stats.games.flatMap((g) => g.players));
  const n = games.length;

  renderHero(games, season, n);
  renderMissions(games, n);
  renderAttributes(games, season);
  renderBadges(games);
  renderGameLog(games);
});

// ---------------------------------------------------------------------------
function renderHero(games, season, n) {
  const wins = games.filter((g) => g.pts > g.oppPts).length;
  document.getElementById("chipGames").textContent = `${n} GAMES PLAYED`;
  document.getElementById("chipRecord").textContent = `${wins}-${n - wins} RECORD`;

  // Team OVR: missions count triple
  const rebR = ratingFor(season.reb / n, MISSION_TIERS.reb);
  const tovR = ratingFor(season.tov / n, MISSION_TIERS.tov);
  const attrRatings = ATTRIBUTES.map((a) => ratingFor(seasonValue(a, games, season), a));
  const ovr = Math.round((rebR * 3 + tovR * 3 + attrRatings.reduce((s, r) => s + r, 0)) / (6 + attrRatings.length));
  countUp(document.getElementById("teamOvr"), ovr, 0);

  // XP
  const goalHits = games.filter((g) => g.reb >= GOALS.reb).length + games.filter((g) => g.tov < GOALS.tov).length;
  const xp = 10 * (season.reb + season.ast + season.stl) + 15 * season.putbacks - 5 * season.tov + 100 * goalHits;
  const levelSize = 500;
  const level = Math.floor(xp / levelSize) + 1;
  const into = xp % levelSize;
  document.getElementById("xpLevel").textContent = `LEVEL ${level}`;
  document.getElementById("xpPoints").textContent = `${xp.toLocaleString()} XP`;
  document.getElementById("xpHint").textContent =
    `${levelSize - into} XP to Level ${level + 1}. Rebounds, assists, steals & putbacks earn XP — turnovers cost XP.`;
  const bar = document.getElementById("xpBar");
  bar.setAttribute("aria-valuenow", String(Math.round((into / levelSize) * 100)));
  requestAnimationFrame(() => {
    document.getElementById("xpFill").style.inlineSize = `${(into / levelSize) * 100}%`;
  });
}

// ---------------------------------------------------------------------------
function buildBarChart(container, games, { max, goal, accentLabel, segments, isHit }) {
  container.innerHTML = "";
  const goalLine = document.createElement("div");
  goalLine.className = "bar-chart__goal";
  goalLine.style.insetBlockEnd = `calc((100% - 1.4rem) * ${goal / max})`;
  container.appendChild(goalLine);
  const legend = document.createElement("span");
  legend.className = "bar-chart__legend";
  legend.textContent = accentLabel;
  container.appendChild(legend);

  games.forEach((g, i) => {
    const segs = segments(g);
    const total = segs.reduce((s, x) => s + x.value, 0);
    const hit = isHit(g);
    const bar = document.createElement("div");
    bar.className = "bar";
    bar.style.setProperty("--h", `${Math.min(100, (total / max) * 100)}%`);
    bar.style.setProperty("--i", i);
    bar.innerHTML = `
      <span class="bar__val">${total}${hit ? '<span class="bar__check" aria-hidden="true">✓</span>' : ""}</span>
      <div class="bar__stack">
        ${segs.map((s) => `<span class="bar__seg bar__seg--${s.cls}" style="--part:${s.value}"></span>`).join("")}
      </div>`;
    container.appendChild(bar);
  });

  const labels = document.createElement("div");
  labels.className = "bar-labels";
  labels.innerHTML = games.map((g, i) => `<span>G${i + 1} ${shortOpp(g.opponent)}</span>`).join("");
  container.after(labels);

  container.setAttribute(
    "aria-label",
    games.map((g, i) => `Game ${i + 1} vs ${g.opponent}: ${segments(g).reduce((s, x) => s + x.value, 0)}${isHit(g) ? " (goal met)" : ""}`).join(". ")
  );
}

function renderMissions(games, n) {
  // Mission 1 — Rebounds
  const rebAvg = avgOf(games, (g) => g.reb);
  const orebAvg = avgOf(games, (g) => g.oreb);
  const drebAvg = avgOf(games, (g) => g.dreb);
  countUp(document.getElementById("rebAvg"), rebAvg);
  document.getElementById("orebAvg").textContent = orebAvg.toFixed(1);
  document.getElementById("drebAvg").textContent = drebAvg.toFixed(1);
  document.getElementById("rebSplitOff").style.flex = `${orebAvg} 0 0`;
  document.getElementById("rebSplitDef").style.flex = `${drebAvg} 0 0`;

  const rebHits = games.map((g) => g.reb >= GOALS.reb);
  buildBarChart(document.getElementById("rebChart"), games, {
    max: 30,
    goal: GOALS.reb,
    accentLabel: "GOAL 20",
    segments: (g) => [{ value: g.oreb, cls: "off" }, { value: g.dreb, cls: "def" }],
    isHit: (g) => g.reb >= GOALS.reb
  });
  const rebStreak = currentStreak(rebHits);
  document.getElementById("rebStatus").innerHTML =
    `GOAL HIT IN <strong>${rebHits.filter(Boolean).length} OF ${n}</strong> GAMES` +
    (rebStreak >= 2 ? ` · 🔥 <strong>${rebStreak}-GAME STREAK</strong>` : "") +
    ` · UP <strong>${games[n - 1].reb - games[0].reb}</strong> SINCE GAME 1`;

  // Mission 2 — Turnovers (lower is better)
  const tovAvg = avgOf(games, (g) => g.tov);
  countUp(document.getElementById("tovAvg"), tovAvg);
  const tovHits = games.map((g) => g.tov < GOALS.tov);
  buildBarChart(document.getElementById("tovChart"), games, {
    max: 18,
    goal: GOALS.tov,
    accentLabel: "UNDER 10",
    segments: (g) => [{ value: g.tov, cls: g.tov < GOALS.tov ? "good" : "miss" }],
    isHit: (g) => g.tov < GOALS.tov
  });
  const drop = games[0].tov - games[n - 1].tov;
  const tovStreak = currentStreak(tovHits);
  document.getElementById("tovStatus").innerHTML =
    `UNDER 10 IN <strong>${tovHits.filter(Boolean).length} OF ${n}</strong> GAMES` +
    (tovStreak >= 2 ? ` · 🔥 <strong>${tovStreak}-GAME STREAK</strong>` : "") +
    (drop > 0 ? ` · DOWN <strong>${drop}</strong> SINCE GAME 1` : "");
}

// ---------------------------------------------------------------------------
function renderAttributes(games, season) {
  const grid = document.getElementById("attrGrid");
  grid.innerHTML = "";
  const recent = games.slice(-2);
  const earlier = games.slice(0, -2);
  const recentSeason = sumLines([]);
  const earlierSeason = sumLines([]);
  recent.forEach((g) => STAT_KEYS.forEach((k) => (recentSeason[k] += g[k])));
  earlier.forEach((g) => STAT_KEYS.forEach((k) => (earlierSeason[k] += g[k])));

  ATTRIBUTES.forEach((attr) => {
    const value = seasonValue(attr, games, season);
    const tier = tierFor(value, attr);
    const rating = ratingFor(value, attr);
    const recentVal = seasonValue(attr, recent, recentSeason);
    const earlierVal = seasonValue(attr, earlier, earlierSeason);
    let delta = recentVal - earlierVal;
    if (attr.lowerIsBetter) delta = -delta;
    const trendCls = Math.abs(delta) < 0.25 ? "flat" : delta > 0 ? "up" : "down";
    const trendTxt = trendCls === "flat" ? "— steady" : `${delta > 0 ? "▲" : "▼"} ${Math.abs(delta).toFixed(1)}${attr.pct ? " pts" : ""} lately`;

    // Next goal to unlock
    const nextIdx = TIER_NAMES.indexOf(tier);
    const nextTarget = attr.tiers[nextIdx];
    const nextTxt = nextTarget !== undefined
      ? `${TIER_LABELS[TIER_NAMES[nextIdx + 1]]} at ${attr.lowerIsBetter ? "≤" : ""}${nextTarget}${attr.pct ? "%" : ""}`
      : "Maxed out!";

    const card = document.createElement("article");
    card.className = `attr-card attr-card--${tier}`;
    card.innerHTML = `
      <span class="attr-card__label">${attr.label}</span>
      <span class="attr-card__value">${value.toFixed(1)}<small>${attr.unit}</small></span>
      <span class="attr-card__rating" aria-label="Rating ${rating}">${rating}</span>
      <div class="attr-card__meter" aria-hidden="true"><span style="--w:${rating}%"></span></div>
      <div class="attr-card__foot">
        <span class="tier tier--${tier}">${TIER_LABELS[tier]}</span>
        <span class="trend trend--${trendCls}">${trendTxt}</span>
      </div>
      <div class="attr-card__foot"><span>Next: ${nextTxt}</span>${attr.lowerIsBetter ? "<span>Fewer is better</span>" : ""}</div>`;
    grid.appendChild(card);
  });
}

// ---------------------------------------------------------------------------
function renderBadges(games) {
  const best = (fn) => Math.max(...games.map(fn));
  const rebStreak = longestStreak(games.map((g) => g.reb >= GOALS.reb));
  const vaultCount = games.filter((g) => g.tov < GOALS.tov).length;
  const bestFt = best((g) => pct(g.ftm, g.fta));

  const badges = [
    { icon: "🧹", name: "Glass Cleaners", desc: "20+ rebounds in 3 straight games", progress: rebStreak, target: 3 },
    { icon: "🔒", name: "Locked Vault", desc: "Under 10 turnovers in a game", progress: vaultCount, target: 1, repeat: true },
    { icon: "🥷", name: "Pickpockets", desc: "10+ team steals in a game", progress: best((g) => g.stl), target: 10 },
    { icon: "🤝", name: "Share the Rock", desc: "15+ team assists in a game", progress: best((g) => g.ast), target: 15 },
    { icon: "🔁", name: "Second Chance", desc: "5+ putbacks in a game", progress: best((g) => g.putbacks), target: 5 },
    { icon: "🎯", name: "Money at the Line", desc: "70%+ free throws in a game", progress: Math.round(bestFt), target: 70, unit: "%" }
  ];

  const grid = document.getElementById("badgeGrid");
  grid.innerHTML = "";
  let unlocked = 0;
  badges.forEach((b) => {
    const isUnlocked = b.progress >= b.target;
    if (isUnlocked) unlocked++;
    const state = isUnlocked
      ? b.repeat ? `UNLOCKED ×${b.progress}` : "UNLOCKED"
      : `BEST ${b.progress}${b.unit || ""} / ${b.target}${b.unit || ""}`;
    const el = document.createElement("article");
    el.className = `team-badge ${isUnlocked ? "is-unlocked" : ""}`;
    el.innerHTML = `
      <div class="team-badge__icon" aria-hidden="true">${b.icon}</div>
      <h3 class="team-badge__name">${b.name}</h3>
      <p class="team-badge__desc">${b.desc}</p>
      ${isUnlocked ? "" : `<div class="team-badge__progress" aria-hidden="true"><span style="--w:${Math.min(100, (b.progress / b.target) * 100)}%"></span></div>`}
      <span class="team-badge__state">${isUnlocked ? "🔓 " : "🔒 "}${state}</span>`;
    grid.appendChild(el);
  });
  document.getElementById("badgeCount").textContent = `${unlocked} of ${badges.length} unlocked`;
}

// ---------------------------------------------------------------------------
function renderGameLog(games) {
  const body = document.getElementById("gameLogBody");
  body.innerHTML = games.map((g, i) => {
    const rebHit = g.reb >= GOALS.reb;
    const tovHit = g.tov < GOALS.tov;
    return `
      <tr>
        <td class="log-game"><strong>vs. ${escapeHTML(g.opponent)}</strong><span>GAME ${i + 1} · ${g.pts > g.oppPts ? "W" : "L"} ${g.pts}–${g.oppPts}</span></td>
        <td class="${rebHit ? "cell-hit" : "cell-miss"}">${g.reb}${rebHit ? " ✓" : ""}</td>
        <td>${g.oreb} / ${g.dreb}</td>
        <td class="${tovHit ? "cell-hit" : "cell-miss"}">${g.tov}${tovHit ? " ✓" : ""}</td>
        <td>${g.ast}</td>
        <td>${g.stl}</td>
        <td>${g.pts}</td>
        <td>${g.tpm}</td>
        <td>${pct(g.fgm, g.fga).toFixed(0)}%</td>
        <td>${pct(g.ftm, g.fta).toFixed(0)}%</td>
        <td>${g.putbacks}</td>
        <td>${g.pip}</td>
        <td>${g.fouls}</td>
      </tr>`;
  }).join("");
}
