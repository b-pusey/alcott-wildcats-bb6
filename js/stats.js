// ============================================================================
// TEAM STATS — PERFORMANCE VS. TEAM GOALS + TRACKED AVERAGES
// 6 Goals: Rebounds (20+), Turnovers (<10), Points (40+), Assists (16+),
//          Steals (10+), Putbacks (8+)
// 4 Tracked Averages (no goals): Paint Points, FG%, FT%, Fouls
// ============================================================================

const REDUCED_MOTION = matchMedia("(prefers-reduced-motion: reduce)").matches;

const HERO_GOALS = {
  reb: 20,
  tov: 10 // strictly less than 10
};

const CHASE_GOALS = [
  { key: "pts", label: "Points", icon: "🏀", goal: 40, unit: "/ G", get: (g) => g.pts },
  { key: "ast", label: "Assists", icon: "🤝", goal: 16, unit: "/ G", get: (g) => g.ast },
  { key: "stl", label: "Steals", icon: "⚡", goal: 10, unit: "/ G", get: (g) => g.stl },
  { key: "putbacks", label: "Putbacks", icon: "🔁", goal: 8, unit: "/ G", get: (g) => g.putbacks }
];

const TRACKED_ONLY = [
  {
    key: "pip",
    label: "Points in Paint",
    unit: "/ G",
    format: (games) => avgOf(games, (g) => g.pip).toFixed(1),
    sub: (games) => `TEAM AVERAGE`
  },
  {
    key: "fgp",
    label: "Field Goal %",
    unit: "%",
    format: (_, season) => pct(season.fgm, season.fga).toFixed(0),
    sub: (_, season) => `${season.fgm}-${season.fga} FG`
  },
  {
    key: "ftp",
    label: "Free Throw %",
    unit: "%",
    format: (_, season) => pct(season.ftm, season.fta).toFixed(0),
    sub: (_, season) => `${season.ftm}-${season.fta} FT`
  },
  {
    key: "fouls",
    label: "Fouls",
    unit: "/ G",
    format: (games) => avgOf(games, (g) => g.fouls).toFixed(1),
    sub: () => `PER GAME AVG`
  }
];

function avgOf(games, getter) {
  return games.length ? games.reduce((s, g) => s + getter(g), 0) / games.length : 0;
}

function countUp(el, value, decimals = 1) {
  const final = value.toFixed(decimals);
  if (REDUCED_MOTION) {
    el.textContent = final;
    return;
  }
  const start = performance.now();
  const dur = 700;
  const tick = (now) => {
    const p = Math.min(1, (now - start) / dur);
    const eased = 1 - Math.pow(1 - p, 3);
    el.textContent = (value * eased).toFixed(decimals);
    if (p < 1) requestAnimationFrame(tick);
    else el.textContent = final;
  };
  requestAnimationFrame(tick);
}

// Build a 12-block stadium LED meter showing progress toward a goal
function buildLedSegments(ratio, met, goalSegmentIdx = -1) {
  const total = 12;
  const litCount = Math.min(total, Math.max(1, Math.round(ratio * total)));
  const isClose = !met && ratio >= 0.8;
  let html = "";
  for (let i = 0; i < total; i++) {
    const classes = ["led-seg"];
    if (i < litCount) {
      classes.push(met ? "is-lit-met" : isClose ? "is-lit-gold" : "is-lit");
    }
    if (i === goalSegmentIdx) classes.push("is-goal-line");
    html += `<span class="${classes.join(" ")}"></span>`;
  }
  return html;
}

document.addEventListener("DOMContentLoaded", async () => {
  const stats = await loadJSON("data/sample-stats.json");
  const games = teamGameTotals(stats);
  const season = sumLines(stats.games.flatMap((g) => g.players));

  const goalStates = [];

  // 1. Hero Goals: Rebounds & Turnovers
  const rebMet = renderRebounds(games);
  const tovMet = renderTurnovers(games);
  goalStates.push({ label: "Rebounds", met: rebMet }, { label: "Turnovers", met: tovMet });

  // 2. 4 Goal Chase Cards
  const chaseStates = renderChaseGoals(games);
  goalStates.push(...chaseStates);

  // 3. Top Bar (Record + Goals Hit LED Scoreboard)
  renderTopBar(games, goalStates);

  // 4. 4 Pure Tracked Averages (no goals)
  renderTrackedOnly(games, season);
});

function renderTopBar(games, goalStates) {
  const wins = games.filter((g) => g.pts > g.oppPts).length;
  const losses = games.length - wins;
  document.getElementById("chipRecord").textContent = `${wins}–${losses}`;

  const hitCount = goalStates.filter((g) => g.met).length;
  document.getElementById("goalsHitCount").textContent = `${hitCount} / ${goalStates.length}`;
  document.getElementById("goalsPips").innerHTML = goalStates
    .map((g) => `<span class="goal-pip ${g.met ? "is-hit" : ""}" title="${g.label}: ${g.met ? "Goal Hit" : "Chasing"}"></span>`)
    .join("");
}

function renderRebounds(games) {
  const rebAvg = avgOf(games, (g) => g.reb);
  const orebAvg = avgOf(games, (g) => g.oreb);
  const drebAvg = avgOf(games, (g) => g.dreb);
  const met = rebAvg >= HERO_GOALS.reb;

  countUp(document.getElementById("rebAvg"), rebAvg);
  document.getElementById("orebAvg").textContent = orebAvg.toFixed(1);
  document.getElementById("drebAvg").textContent = drebAvg.toFixed(1);
  document.getElementById("rebSplitOff").style.flex = `${orebAvg} 0 0`;
  document.getElementById("rebSplitDef").style.flex = `${drebAvg} 0 0`;

  const card = document.getElementById("cardReb");
  const badge = document.getElementById("rebGoalBadge");
  const delta = document.getElementById("rebDelta");

  card.classList.toggle("is-met", met);
  if (met) {
    badge.textContent = "✓ GOAL HIT · 20+";
    badge.classList.add("is-met");
    delta.textContent = `+${(rebAvg - HERO_GOALS.reb).toFixed(1)} ABOVE GOAL`;
    delta.classList.add("is-met");
  } else {
    badge.textContent = "GOAL 20+";
    delta.textContent = `${(HERO_GOALS.reb - rebAvg).toFixed(1)} TO GOAL`;
  }

  // Scale 0..25 where segment 9 (10th block = 83%) is the 20-rebound goal line
  const ratio = Math.min(1, rebAvg / 25);
  document.getElementById("rebLedMeter").innerHTML = buildLedSegments(ratio, met, 9);
  return met;
}

function renderTurnovers(games) {
  const tovAvg = avgOf(games, (g) => g.tov);
  const met = tovAvg < HERO_GOALS.tov;

  countUp(document.getElementById("tovAvg"), tovAvg);

  const card = document.getElementById("cardTov");
  const badge = document.getElementById("tovGoalBadge");
  const delta = document.getElementById("tovDelta");

  card.classList.toggle("is-met", met);
  if (met) {
    badge.textContent = "✓ GOAL HIT · <10";
    badge.classList.add("is-met");
    delta.textContent = `${(HERO_GOALS.tov - tovAvg).toFixed(1)} UNDER LIMIT`;
    delta.classList.add("is-met");
  } else {
    badge.textContent = "GOAL < 10";
    delta.textContent = `${(tovAvg - 9.9).toFixed(1)} TO CUT`;
  }

  const posPct = Math.min(98, Math.max(4, (tovAvg / 18) * 100));
  requestAnimationFrame(() => {
    document.getElementById("tovGaugeFill").style.inlineSize = `${posPct}%`;
    document.getElementById("tovMarker").style.insetInlineStart = `calc(${posPct}% - 2px)`;
  });
  return met;
}

function renderChaseGoals(games) {
  const grid = document.getElementById("goalChaseGrid");
  grid.innerHTML = "";
  const states = [];

  CHASE_GOALS.forEach((item) => {
    const val = avgOf(games, item.get);
    const ratio = val / item.goal;
    const met = val >= item.goal;
    const isClose = !met && ratio >= 0.8;
    const pctNum = Math.round(ratio * 100);
    const statusText = met
      ? `+${(val - item.goal).toFixed(1)} ABOVE GOAL`
      : `${(item.goal - val).toFixed(1)} TO GOAL`;

    states.push({ label: item.label, met });

    const card = document.createElement("article");
    card.className = `goal-card ${met ? "is-met" : isClose ? "is-close" : ""}`;
    card.innerHTML = `
      <div class="goal-card__top">
        <span class="goal-card__title"><span aria-hidden="true">${item.icon}</span>${item.label}</span>
        <span class="goal-card__target">${met ? "✓ HIT" : `GOAL ${item.goal}+`}</span>
      </div>
      <div class="goal-card__nums">
        <div class="goal-card__actual">
          <strong>${val.toFixed(1)}</strong>
          <span>/ ${item.goal}</span>
        </div>
        <span class="goal-card__pct">${pctNum}%</span>
      </div>
      <div class="led-meter" aria-hidden="true">${buildLedSegments(Math.min(1, ratio), met)}</div>
      <div class="goal-card__foot">
        <span>PER GAME AVG</span>
        <strong>${statusText}</strong>
      </div>
    `;
    grid.appendChild(card);
  });

  return states;
}

function renderTrackedOnly(games, season) {
  const grid = document.getElementById("trackedGrid");
  grid.innerHTML = TRACKED_ONLY.map((item) => `
    <article class="tracked-card">
      <div class="tracked-card__meta">
        <span class="tracked-card__label">${item.label}</span>
        <span class="tracked-card__sub">${item.sub(games, season)}</span>
      </div>
      <span class="tracked-card__val">${item.format(games, season)}<small>${item.unit}</small></span>
    </article>
  `).join("");
}
