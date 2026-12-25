// ============================================================================
// GAME DAY ARENA — Split-screen Alcott vs Opponent + Live Dual-Team Stats & PBP
// ============================================================================

const RSVP_ORDER = { in: 0, maybe: 1, none: 2, out: 3 };
const RSVP_LABEL = { in: "IN", maybe: "MAYBE", out: "OUT", none: "NO REPLY" };
const LIVE_STORAGE_PREFIX = "alcott_team_sheet_v3_";

const ALCOTT_THEME = {
  school: "Alcott",
  mascot: "Wildcats",
  primary: "#0052B4",
  dark: "#07183c",
  accent: "#38bdf8",
  glow: "rgba(56, 189, 248, 0.48)",
  img: "assets/wildcat-mascot.png"
};

let currentGameObj = null;
let currentOppMeta = null;
let currentLiveState = null;
let activeStatsTeam = "alcott"; // "alcott" | "away"

document.addEventListener("DOMContentLoaded", async () => {
  const [schedule, roster, rsvp, standings] = await Promise.all([
    loadJSON("data/schedule.json"),
    loadJSON("data/roster.json"),
    loadJSON("data/rsvp.json").catch(() => ({ games: {} })),
    loadJSON("data/standings.json").catch(() => ({ teams: {} }))
  ]);

  const games = schedule.games
    .filter((g) => !g.canceled)
    .sort((a, b) => new Date(a.start) - new Date(b.start));
  const id = new URLSearchParams(location.search).get("id");
  const idx = Math.max(0, games.findIndex((g) => g.id === id));
  const game = games[idx];
  const opp = getOpponentMeta(game.opponent);
  const rsvpMap = (rsvp.games && rsvp.games[game.id]) || {};

  currentGameObj = game;
  currentOppMeta = opp;

  // Link dev-only Stat Sheet button directly to this game
  const ssLink = document.getElementById("statSheetLink");
  if (ssLink) {
    const ssUrl = new URL("stat-sheet.html", location.href);
    ssUrl.searchParams.set("game", game.id);
    if (new URLSearchParams(location.search).get("preview") === "1") {
      ssUrl.searchParams.set("preview", "1");
    }
    ssLink.href = ssUrl.pathname.split("/").pop() + ssUrl.search;
  }

  // Configure team toggle labels & opponent crest
  const awayCrest = document.getElementById("statsAwayCrest");
  if (awayCrest) {
    awayCrest.src = opp.img;
    awayCrest.alt = `${opp.school} ${opp.mascot}`;
  }
  const awayLabel = document.getElementById("statsAwayLabel");
  if (awayLabel) {
    awayLabel.textContent = opp.school.toUpperCase();
  }
  const pbpList = document.getElementById("gamePbpList");
  if (pbpList) {
    pbpList.style.setProperty("--pbp-away-primary", opp.primary);
    pbpList.style.setProperty("--pbp-away-accent", opp.accent);
  }

  wireStatsTeamToggle();

  renderMatchup(game, idx, games.length, null, standings.teams || {});
  renderRsvp(roster.players, rsvpMap);
  renderPager(games, idx);

  // Subscribe to live game state (localStorage now; Firestore plug-in ready in Step 2)
  subscribeToLiveGame(game.id, (liveState) => {
    currentLiveState = liveState;
    renderLiveScoreAndStatus(game, liveState);
    renderLineScore(game, liveState);
    renderBoxScore(liveState);
    renderGamePlayByPlay(liveState, opp);
  });
});

// ---------------------------------------------------------------------------
// LIVE STATE PROVIDER (localStorage v3 + cross-tab storage sync; Firestore-ready)
// ---------------------------------------------------------------------------
function emptyTeamStats() {
  return {
    fg2m: 0,
    fg3m: 0,
    fgMiss: 0,
    ftm: 0,
    ftMiss: 0,
    manualPts: 0,
    oreb: 0,
    dreb: 0,
    tov: 0,
    ast: 0,
    stl: 0,
    putbacks: 0
  };
}

function sanitizeTeamStats(raw) {
  const base = emptyTeamStats();
  if (!raw || typeof raw !== "object") return base;
  Object.keys(base).forEach((k) => {
    const v = Number(raw[k]);
    if (Number.isFinite(v)) {
      base[k] = k === "manualPts" ? v : Math.max(0, v);
    }
  });
  // Migrate legacy combined `reb` if present and oreb/dreb are zero
  if (Number.isFinite(Number(raw.reb)) && Number(raw.reb) > 0 && base.oreb === 0 && base.dreb === 0) {
    base.dreb = Math.max(0, Number(raw.reb));
  }
  return base;
}

function deriveTeamTotals(stats) {
  const s = stats || emptyTeamStats();
  const fgm = Math.max(0, s.fg2m + s.fg3m);
  const fga = Math.max(0, fgm + s.fgMiss);
  const ftm = Math.max(0, s.ftm);
  const fta = Math.max(0, ftm + s.ftMiss);
  const pts = Math.max(0, s.fg2m * 2 + s.fg3m * 3 + s.ftm + s.manualPts);
  const oreb = Math.max(0, s.oreb);
  const dreb = Math.max(0, s.dreb);
  return {
    pts,
    fgm,
    fga,
    fgPct: fga > 0 ? Math.round((fgm / fga) * 100) : 0,
    ftm,
    fta,
    ftPct: fta > 0 ? Math.round((ftm / fta) * 100) : 0,
    oreb,
    dreb,
    reb: oreb + dreb,
    tov: Math.max(0, s.tov),
    ast: Math.max(0, s.ast),
    stl: Math.max(0, s.stl),
    putbacks: Math.max(0, s.putbacks)
  };
}

function loadLocalLiveState(gameId) {
  try {
    const raw = localStorage.getItem(`${LIVE_STORAGE_PREFIX}${gameId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    return {
      version: 3,
      gameId,
      opponent: parsed.opponent || "",
      teams: {
        alcott: sanitizeTeamStats(parsed.teams?.alcott),
        away: sanitizeTeamStats(parsed.teams?.away)
      },
      history: Array.isArray(parsed.history) ? parsed.history : [],
      completedAt: Number.isFinite(parsed.completedAt) ? parsed.completedAt : null,
      updatedAt: Number.isFinite(parsed.updatedAt) ? parsed.updatedAt : null
    };
  } catch {
    return null;
  }
}

function hasLiveActivity(liveState) {
  if (!liveState) return false;
  if (liveState.completedAt) return true;
  if (liveState.history && liveState.history.length > 0) return true;
  const a = deriveTeamTotals(liveState.teams?.alcott);
  const o = deriveTeamTotals(liveState.teams?.away);
  return a.pts > 0 || o.pts > 0 || a.fga > 0 || o.fga > 0 || a.reb > 0 || o.reb > 0;
}

function subscribeToLiveGame(gameId, onUpdate) {
  const key = `${LIVE_STORAGE_PREFIX}${gameId}`;
  onUpdate(loadLocalLiveState(gameId));

  const onStorage = (e) => {
    if (e.key === null || e.key === key) {
      onUpdate(loadLocalLiveState(gameId));
    }
  };
  window.addEventListener("storage", onStorage);
  return () => window.removeEventListener("storage", onStorage);
}

// ---------------------------------------------------------------------------
// MATCHUP & LIVE SCORE RENDERING
// ---------------------------------------------------------------------------
function renderMatchup(game, idx, total, liveState, standings) {
  const opp = getOpponentMeta(game.opponent);
  const oppRec = standings[opp.school]?.record || "0-0";
  const alcottRec = standings.Alcott?.record || "0-0";
  const body = document.getElementById("gameBody");
  body.style.setProperty("--opp-primary", opp.primary);
  body.style.setProperty("--opp-dark", opp.dark);
  body.style.setProperty("--opp-accent", opp.accent);
  body.style.setProperty("--opp-glow", opp.glow);

  document.title = `Alcott vs. ${opp.school} ${opp.mascot} — ${game.isScrimmage ? "Scrimmage" : `Game ${idx + 1}`}`;
  document.getElementById("gameHeading").textContent = `Alcott Wildcats vs. ${opp.school} ${opp.mascot}`;
  document.getElementById("gameEyebrow").textContent = game.isScrimmage ? "SCRIMMAGE" : `GAME ${idx + 1} / ${total}`;
  document.getElementById("gameDate").textContent = fmtDate(game.start, {
    weekday: "short",
    month: "short",
    day: "numeric"
  });
  document.getElementById("gameTime").textContent = fmtTime(game.start);
  document.getElementById("gameArrival").textContent = `(Arrive ${fmtTime(game.arrival)})`;
  document.getElementById("gameLocation").textContent = game.location;
  document.getElementById("gameLocationLink").href = game.mapsUrl;

  document.querySelector(".faceoff-team--alcott .team-title-block__mascot").textContent = `WILDCATS (${alcottRec})`;
  document.getElementById("oppSchool").textContent = opp.school.toUpperCase();
  document.getElementById("oppMascotName").textContent = game.isScrimmage
    ? `${opp.mascot.toUpperCase()} · SCRIMMAGE`
    : `${opp.mascot.toUpperCase()} (${oppRec})`;
  document.getElementById("oppMascotArt").innerHTML = renderMascotSVG(opp);
  document.getElementById("oppBgWatermark").innerHTML = renderMascotSVG(opp);

  renderLiveScoreAndStatus(game, liveState);
}

function renderLiveScoreAndStatus(game, liveState) {
  const statusEl = document.getElementById("gameCountdown");
  const aScore = document.getElementById("alcottScore");
  const oScore = document.getElementById("oppScore");
  const hasRealScore = game.scoreFor !== null && game.scoreAgainst !== null;
  const active = hasLiveActivity(liveState);

  statusEl.classList.remove("faceoff-status--live");

  if (active) {
    const aPts = deriveTeamTotals(liveState.teams.alcott).pts;
    const oPts = deriveTeamTotals(liveState.teams.away).pts;
    const isFinal = Boolean(liveState.completedAt);
    const won = aPts > oPts;

    if (isFinal) {
      statusEl.textContent = won ? "FINAL · WIN" : "FINAL";
    } else {
      statusEl.textContent = "● LIVE";
      statusEl.classList.add("faceoff-status--live");
    }

    aScore.textContent = aPts;
    oScore.textContent = oPts;
    aScore.classList.remove("is-hidden");
    oScore.classList.remove("is-hidden");
    aScore.classList.toggle("is-winner", isFinal && won);
    oScore.classList.toggle("is-winner", isFinal && oPts > aPts);
    return;
  }

  if (hasRealScore) {
    const aPts = game.scoreFor;
    const oPts = game.scoreAgainst;
    const won = aPts > oPts;
    statusEl.textContent = won ? "FINAL · WIN" : "FINAL";
    aScore.textContent = aPts;
    oScore.textContent = oPts;
    aScore.classList.remove("is-hidden");
    oScore.classList.remove("is-hidden");
    aScore.classList.toggle("is-winner", won);
    oScore.classList.toggle("is-winner", !won && oPts > aPts);
  } else {
    statusEl.textContent = formatCountdown(game.start);
    aScore.textContent = "0";
    oScore.textContent = "0";
    aScore.classList.remove("is-hidden", "is-winner");
    oScore.classList.remove("is-hidden", "is-winner");
  }
}

function renderLineScore(game, liveState) {
  const tbody = document.getElementById("lineScoreBody");
  if (!tbody) return;
  const opp = getOpponentMeta(game.opponent);
  const active = hasLiveActivity(liveState);
  const hasScore = game.scoreFor !== null && game.scoreAgainst !== null;

  const aH1 = game.halves?.alcott?.[0] ?? "—";
  const aH2 = game.halves?.alcott?.[1] ?? "—";
  const oH1 = game.halves?.opp?.[0] ?? "—";
  const oH2 = game.halves?.opp?.[1] ?? "—";

  let aFinal = "—";
  let oFinal = "—";
  let aWon = false;
  let oWon = false;

  if (active) {
    aFinal = deriveTeamTotals(liveState.teams.alcott).pts;
    oFinal = deriveTeamTotals(liveState.teams.away).pts;
    if (liveState.completedAt) {
      aWon = aFinal > oFinal;
      oWon = oFinal > aFinal;
    }
  } else if (hasScore) {
    aFinal = game.scoreFor;
    oFinal = game.scoreAgainst;
    aWon = aFinal > oFinal;
    oWon = oFinal > aFinal;
  }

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

// ---------------------------------------------------------------------------
// ROSTER RSVP
// ---------------------------------------------------------------------------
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

// ---------------------------------------------------------------------------
// DUAL-TEAM MASCOT-THEMED TEAM STATS (8 METRICS) + PLAY-BY-PLAY
// ---------------------------------------------------------------------------
function wireStatsTeamToggle() {
  document.querySelectorAll("[data-stats-team]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const next = btn.dataset.statsTeam;
      if (next !== "alcott" && next !== "away") return;
      activeStatsTeam = next;
      renderBoxScore(currentLiveState);
    });
  });
}

function renderBoxScore(liveState) {
  const panel = document.getElementById("teamStatsPanel");
  const wm = document.getElementById("statsPanelWm");
  const grid = document.getElementById("boxGrid");
  if (!panel || !grid) return;

  const isAlcott = activeStatsTeam === "alcott";
  const theme = isAlcott ? ALCOTT_THEME : (currentOppMeta || ALCOTT_THEME);

  panel.style.setProperty("--stats-primary", theme.primary);
  panel.style.setProperty("--stats-dark", theme.dark);
  panel.style.setProperty("--stats-accent", theme.accent);
  panel.style.setProperty("--stats-glow", theme.glow);
  if (wm) wm.src = theme.img;

  document.querySelectorAll("[data-stats-team]").forEach((btn) => {
    const active = btn.dataset.statsTeam === activeStatsTeam;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-pressed", String(active));
  });

  const rawTeam = liveState?.teams?.[activeStatsTeam] || emptyTeamStats();
  const t = deriveTeamTotals(rawTeam);
  const active = hasLiveActivity(liveState);
  const alcottHasActivity = isAlcott && active;

  const items = [
    {
      label: "FG%",
      value: `${t.fgPct}%`,
      note: `${t.fgm}/${t.fga} · GOAL 25%+`,
      cls: alcottHasActivity && t.fga > 0 && t.fgPct >= 25 ? "hit" : ""
    },
    {
      label: "FT%",
      value: `${t.ftPct}%`,
      note: `${t.ftm}/${t.fta} · GOAL 45%+`,
      cls: alcottHasActivity && t.fta > 0 && t.ftPct >= 45 ? "hit" : ""
    },
    {
      label: "OFF REB",
      value: t.oreb,
      note: `TOT ${t.reb}/20+`,
      cls: alcottHasActivity && t.reb >= 20 ? "hit" : ""
    },
    {
      label: "DEF REB",
      value: t.dreb,
      note: `TOT ${t.reb}/20+`,
      cls: alcottHasActivity && t.reb >= 20 ? "hit" : ""
    },
    {
      label: "TURNOVERS",
      value: t.tov,
      note: "GOAL <10",
      cls: alcottHasActivity ? (t.tov >= 10 ? "warn" : "hit") : ""
    },
    {
      label: "ASSISTS",
      value: t.ast,
      note: "GOAL 10+",
      cls: alcottHasActivity && t.ast >= 10 ? "hit" : ""
    },
    {
      label: "STEALS",
      value: t.stl,
      note: "GOAL 10+",
      cls: alcottHasActivity && t.stl >= 10 ? "hit" : ""
    },
    {
      label: "PUTBACKS",
      value: t.putbacks,
      note: "GOAL 8+",
      cls: alcottHasActivity && t.putbacks >= 8 ? "hit" : ""
    }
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

function renderGamePlayByPlay(liveState, oppMeta) {
  const countEl = document.getElementById("gamePbpCount");
  const listEl = document.getElementById("gamePbpList");
  if (!countEl || !listEl) return;

  const history = liveState?.history || [];
  countEl.textContent = `${history.length} PLAY${history.length === 1 ? "" : "S"}`;

  if (!history.length) {
    listEl.innerHTML = `<li class="game-pbp__empty">No plays logged yet — live updates appear here during the game.</li>`;
    return;
  }

  const oppShort = (oppMeta?.school || "AWAY").toUpperCase();
  listEl.innerHTML = history
    .slice()
    .reverse()
    .map((h) => {
      const isAlcott = h.team === "alcott";
      const pillCls = isAlcott ? "game-pbp__pill--alcott" : "game-pbp__pill--away";
      const pillTxt = isAlcott ? "ALCOTT" : oppShort;
      const clock = h.ts
        ? new Date(h.ts).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })
        : "";
      return `
        <li class="game-pbp__row">
          <span class="game-pbp__pill ${pillCls}">${escapeHTML(pillTxt)}</span>
          <span class="game-pbp__action">${escapeHTML(h.label || "")}</span>
          <span class="game-pbp__score">${escapeHTML(h.score || "0–0")}</span>
          <span class="game-pbp__time">${escapeHTML(clock)}</span>
        </li>`;
    })
    .join("");
}

// ---------------------------------------------------------------------------
// PAGER
// ---------------------------------------------------------------------------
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
