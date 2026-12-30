// ============================================================================
// ALCOTT WILDCATS — Dual-Team Mascot-Themed 1-Tap Stat Sheet v3 (DEV ONLY)
// Zero Youth PII: Team-level aggregate stats only (Alcott + Away)
// ============================================================================

const STORAGE_PREFIX = "alcott_team_sheet_v3_";
const GRACE_MS = 48 * 60 * 60 * 1000; // 48-hour edit grace period

const ALCOTT_META = {
  school: "Alcott",
  mascot: "Wildcats",
  primary: "#0052B4",
  dark: "#07183c",
  accent: "#38bdf8",
  glow: "rgba(56, 189, 248, 0.48)",
  img: "assets/wildcat-mascot.png"
};

let gamesList = [];
let currentGame = null;
let currentOppMeta = null;
let activeTeam = "alcott"; // "alcott" | "away"
let sheetState = null;
let toastTimer = null;
let graceTicker = null;
let whistleTimer = null;

// Live Firestore broadcast state (default: private LOCAL mode)
let isLiveMode = false;
let unsubLiveGame = null;
let pendingBackupPrompt = false;
let lastPublishedTs = 0;

function whenAlcottLiveReady(cb) {
  if (window.AlcottLive) {
    cb(window.AlcottLive);
  } else {
    window.addEventListener("alcott-live-ready", () => cb(window.AlcottLive), { once: true });
  }
}

document.addEventListener("DOMContentLoaded", async () => {
  try {
    const schedule = await loadJSON("data/schedule.json");
    gamesList = (schedule.games || [])
      .filter((g) => !g.canceled)
      .sort((a, b) => new Date(a.start) - new Date(b.start));

    const initialGame = pickInitialGame(gamesList);
    populateGameSelector(gamesList, initialGame?.id);
    if (initialGame) {
      selectGame(initialGame.id, { updateUrl: false });
    }

    wireControls();
    updateModeBadge();
    startGraceTicker();

    // Initialize Official Scorer mode if ?scorer=<key> or existing tab session
    whenAlcottLiveReady(async (live) => {
      await initLiveScorerFromUrlOrSession(live);
    });
  } catch {
    showToast("Could not load schedule");
  }
});

// ---------------------------------------------------------------------------
// GAME SELECTION & LOCALSTORAGE AUTO-SAVE (v3 Dual-Team Schema)
// ---------------------------------------------------------------------------
function pickInitialGame(games) {
  if (!games.length) return null;
  const params = new URLSearchParams(location.search);
  const paramId = params.get("game") || params.get("id");
  if (paramId) {
    const match = games.find((g) => g.id === paramId);
    if (match) return match;
  }
  const now = Date.now();
  const upcoming = games.find((g) => new Date(g.end || g.start).getTime() >= now);
  return upcoming || games[0];
}

function storageKey(gameId) {
  return `${STORAGE_PREFIX}${gameId}`;
}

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
    blk: 0
  };
}

function createEmptyState(game) {
  const away = emptyTeamStats();
  if (typeof game.scoreAgainst === "number" && game.scoreAgainst > 0) {
    away.manualPts = game.scoreAgainst;
  }
  return {
    version: 3,
    gameId: game.id,
    opponent: game.opponent,
    teams: {
      alcott: emptyTeamStats(),
      away
    },
    activeHalf: 1,
    halves: {
      alcott: [0, 0],
      away: [away.manualPts || 0, 0]
    },
    history: [],
    completedAt: null,
    updatedAt: Date.now()
  };
}

function sanitizeHalves(rawHalves, teams) {
  const clamp = (v) => Math.max(0, Math.trunc(Number(v) || 0));
  if (
    rawHalves &&
    Array.isArray(rawHalves.alcott) &&
    rawHalves.alcott.length === 2 &&
    Array.isArray(rawHalves.away) &&
    rawHalves.away.length === 2
  ) {
    return {
      alcott: [clamp(rawHalves.alcott[0]), clamp(rawHalves.alcott[1])],
      away: [clamp(rawHalves.away[0]), clamp(rawHalves.away[1])]
    };
  }
  return {
    alcott: [deriveTotals(teams.alcott).pts, 0],
    away: [deriveTotals(teams.away).pts, 0]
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

function loadGameState(game) {
  try {
    const raw = localStorage.getItem(storageKey(game.id));
    if (!raw) return createEmptyState(game);
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return createEmptyState(game);
    const teams = {
      alcott: sanitizeTeamStats(parsed.teams?.alcott),
      away: sanitizeTeamStats(parsed.teams?.away)
    };
    return {
      version: 3,
      gameId: game.id,
      opponent: game.opponent,
      teams,
      activeHalf: parsed.activeHalf === 2 ? 2 : 1,
      halves: sanitizeHalves(parsed.halves, teams),
      history: Array.isArray(parsed.history) ? parsed.history : [],
      completedAt: Number.isFinite(parsed.completedAt) ? parsed.completedAt : null,
      updatedAt: Number.isFinite(parsed.updatedAt) ? parsed.updatedAt : Date.now()
    };
  } catch {
    return createEmptyState(game);
  }
}

function saveGameState({ publish = true } = {}) {
  if (!currentGame || !sheetState) return;
  sheetState.updatedAt = Date.now();
  try {
    localStorage.setItem(storageKey(currentGame.id), JSON.stringify(sheetState));
    refreshSelectorLabels();
  } catch {
    showToast("Storage full — tap COPY STATS to save");
  }

  // Only push to Firestore when explicitly authorized in ● LIVE mode
  if (publish && isLiveMode && window.AlcottLive?.isAuthorized()) {
    lastPublishedTs = sheetState.updatedAt;
    window.AlcottLive.publishGame(currentGame.id, sheetState).then((res) => {
      if (!res.ok) {
        showToast(`Live sync error: ${res.error || "retry"}`);
      }
    });
  }
}

function hasSheetActivity(state) {
  if (!state) return false;
  if (state.completedAt) return true;
  if (Array.isArray(state.history) && state.history.length > 0) return true;
  const a = deriveTotals(sanitizeTeamStats(state.teams?.alcott));
  const o = deriveTotals(sanitizeTeamStats(state.teams?.away));
  return a.pts > 0 || o.pts > 0 || a.fga > 0 || o.fga > 0 || a.reb > 0 || o.reb > 0;
}

function adoptCloudState(cloudDoc) {
  if (!currentGame || !cloudDoc) return;
  const teams = {
    alcott: sanitizeTeamStats(cloudDoc.teams?.alcott),
    away: sanitizeTeamStats(cloudDoc.teams?.away)
  };
  sheetState = {
    version: 3,
    gameId: currentGame.id,
    opponent: cloudDoc.opponent || currentGame.opponent,
    teams,
    activeHalf: cloudDoc.activeHalf === 2 ? 2 : 1,
    halves: sanitizeHalves(cloudDoc.halves, teams),
    history: Array.isArray(cloudDoc.history) ? cloudDoc.history : [],
    completedAt: Number.isFinite(cloudDoc.completedAt) ? cloudDoc.completedAt : null,
    updatedAt: Number.isFinite(cloudDoc.updatedAt) ? cloudDoc.updatedAt : Date.now()
  };
  try {
    localStorage.setItem(storageKey(currentGame.id), JSON.stringify(sheetState));
    refreshSelectorLabels();
  } catch {
    // ignore
  }
  renderAll();
}

function updateModeBadge() {
  const btn = document.getElementById("modeBadgeBtn");
  if (!btn) return;
  if (isLiveMode) {
    btn.textContent = "● LIVE";
    btn.classList.add("is-live");
    btn.title = "Broadcasting live to website — tap for options";
  } else {
    btn.textContent = "LOCAL";
    btn.classList.remove("is-live");
    btn.title = "Private to your phone — tap to enter Official Scorer key";
  }
}

function stopLiveSubscription() {
  if (unsubLiveGame) {
    unsubLiveGame();
    unsubLiveGame = null;
  }
}

function startLiveSubscriptionForCurrentGame({ offerBackupPromote = false } = {}) {
  stopLiveSubscription();
  if (!isLiveMode || !window.AlcottLive || !currentGame) return;
  const gameId = currentGame.id;
  pendingBackupPrompt = offerBackupPromote;

  unsubLiveGame = window.AlcottLive.subscribeGame(
    gameId,
    (cloudDoc) => {
      if (!currentGame || currentGame.id !== gameId || !isLiveMode) return;
      const cloudActive = hasSheetActivity(cloudDoc);
      const localActive = hasSheetActivity(sheetState);

      if (pendingBackupPrompt) {
        pendingBackupPrompt = false;
        const countsDiffer =
          !cloudActive ||
          (cloudDoc.history?.length || 0) !== (sheetState.history?.length || 0) ||
          (cloudDoc.updatedAt || 0) !== (sheetState.updatedAt || 0);

        if (localActive && countsDiffer) {
          const publishLocal = confirm("Publish your local stats for this game to the live site?");
          if (publishLocal) {
            lastPublishedTs = Date.now();
            sheetState.updatedAt = lastPublishedTs;
            window.AlcottLive.publishGame(gameId, sheetState).then((res) => {
              if (res.ok) showToast("Published local stats to live site!");
              else showToast(`Live publish failed: ${res.error || "error"}`);
            });
            return;
          }
          if (cloudActive) {
            adoptCloudState(cloudDoc);
            showToast("Loaded live game stats");
          }
          return;
        }

        if (cloudActive && !localActive) {
          adoptCloudState(cloudDoc);
          showToast("Synced live game stats");
        }
        return;
      }

      // Subsequent updates (halftime handoff sync from another official scorer)
      if (!cloudDoc) return;
      const cloudTs = Number(cloudDoc.updatedAt) || 0;
      if (cloudTs === lastPublishedTs) return;
      if (cloudTs > (sheetState?.updatedAt || 0)) {
        adoptCloudState(cloudDoc);
      }
    },
    () => {
      // Ignore transient offline listener errors
    }
  );
}

async function initLiveScorerFromUrlOrSession(live) {
  const params = new URLSearchParams(location.search);
  const scorerKey = params.get("scorer");

  if (scorerKey) {
    // Strip ?scorer= from URL immediately so screenshots never leak the key
    params.delete("scorer");
    const qs = params.toString();
    history.replaceState(null, "", location.pathname + (qs ? `?${qs}` : ""));

    const res = await live.authorizeScorer(scorerKey);
    if (res.ok) {
      isLiveMode = true;
      updateModeBadge();
      startLiveSubscriptionForCurrentGame({ offerBackupPromote: true });
      showToast("● LIVE TO SITE — Official Scorer active");
    } else {
      isLiveMode = false;
      updateModeBadge();
      showToast("Invalid Official Scorer key — staying in LOCAL mode");
    }
    return;
  }

  const restored = await live.tryRestoreScorerSession();
  if (restored) {
    isLiveMode = true;
    updateModeBadge();
    startLiveSubscriptionForCurrentGame({ offerBackupPromote: false });
  }
}

async function handleModeBadgeClick() {
  if (isLiveMode) {
    const exit = confirm(
      "Currently broadcasting ● LIVE to the website.\n\nSwitch back to private LOCAL MODE?"
    );
    if (!exit) return;
    window.AlcottLive?.exitLiveMode();
    isLiveMode = false;
    stopLiveSubscription();
    updateModeBadge();
    showToast("Switched to private LOCAL mode");
    return;
  }

  if (!window.AlcottLive) {
    showToast("Live sync loading — try again in a second");
    return;
  }

  const key = prompt("Enter Official Scorer key to broadcast ● LIVE to the website:");
  if (!key || !key.trim()) return;

  const res = await window.AlcottLive.authorizeScorer(key.trim());
  if (res.ok) {
    isLiveMode = true;
    updateModeBadge();
    startLiveSubscriptionForCurrentGame({ offerBackupPromote: true });
    showToast("● LIVE TO SITE — Official Scorer active");
  } else {
    isLiveMode = false;
    updateModeBadge();
    showToast("Invalid Official Scorer key — staying in LOCAL mode");
  }
}

function getLockStatus(state) {
  if (!state || !state.completedAt) return { mode: "live" };
  return { mode: "complete" };
}

function isLocked() {
  return false;
}

function formatCompletedStamp(ts) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: TIMEZONE,
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit"
  }).format(new Date(ts));
}

function getSavedBadge(gameId) {
  try {
    const raw = localStorage.getItem(storageKey(gameId));
    if (!raw) return "";
    const p = JSON.parse(raw);
    if (!p) return "";
    if (p.completedAt) return "✓ ";
  } catch {
    // ignore
  }
  return "";
}

function formatGameOptionLabel(g) {
  const d = g.isTbc || !g.start ? "TBC" : fmtDate(g.start, { month: "numeric", day: "numeric" });
  return `${getSavedBadge(g.id)}${d} ${g.opponent}`;
}

function populateGameSelector(games, selectedId) {
  const sel = document.getElementById("gameSelect");
  sel.innerHTML = games
    .map((g) => `<option value="${escapeHTML(g.id)}"${g.id === selectedId ? " selected" : ""}>${escapeHTML(formatGameOptionLabel(g))}</option>`)
    .join("");
}

function refreshSelectorLabels() {
  const sel = document.getElementById("gameSelect");
  if (!sel) return;
  Array.from(sel.options).forEach((opt) => {
    const g = gamesList.find((x) => x.id === opt.value);
    if (!g) return;
    opt.textContent = formatGameOptionLabel(g);
  });
}

function selectGame(gameId, { updateUrl = true } = {}) {
  const game = gamesList.find((g) => g.id === gameId);
  if (!game) return;
  currentGame = game;
  currentOppMeta = getOpponentMeta(game.opponent);
  activeTeam = "alcott";
  sheetState = loadGameState(game);

  // Apply opponent identity to Away scoreboard card
  const awayCard = document.getElementById("cardAway");
  awayCard.style.setProperty("--card-primary", currentOppMeta.primary);
  awayCard.style.setProperty("--card-dark", currentOppMeta.dark);
  awayCard.style.setProperty("--card-accent", currentOppMeta.accent);
  awayCard.style.setProperty("--card-glow", currentOppMeta.glow);

  document.getElementById("awayCrest").src = currentOppMeta.img;
  document.getElementById("awayCrest").alt = `${currentOppMeta.school} ${currentOppMeta.mascot}`;
  document.getElementById("awaySchoolName").textContent = currentOppMeta.school.toUpperCase();

  // Set CSS vars for PBP away pills
  const pbpList = document.getElementById("pbpList");
  pbpList.style.setProperty("--pbp-away-primary", currentOppMeta.primary);
  pbpList.style.setProperty("--pbp-away-accent", currentOppMeta.accent);

  if (updateUrl) {
    const u = new URL(location.href);
    u.searchParams.set("game", game.id);
    u.searchParams.delete("id");
    history.replaceState(null, "", u.pathname + u.search);
  }

  renderAll();
  if (isLiveMode) {
    startLiveSubscriptionForCurrentGame({ offerBackupPromote: true });
  }
}

function setActiveTeam(teamKey) {
  if (teamKey !== "alcott" && teamKey !== "away") return;
  if (activeTeam === teamKey) return;
  activeTeam = teamKey;
  renderAll();
}

// ---------------------------------------------------------------------------
// DERIVED TOTALS (Strictly clamped >= 0)
// ---------------------------------------------------------------------------
function deriveTotals(stats) {
  const fgm = Math.max(0, stats.fg2m + stats.fg3m);
  const fga = Math.max(0, fgm + stats.fgMiss);
  const ftm = Math.max(0, stats.ftm);
  const fta = Math.max(0, ftm + stats.ftMiss);
  const pts = Math.max(0, stats.fg2m * 2 + stats.fg3m * 3 + stats.ftm + stats.manualPts);
  const fgPct = fga > 0 ? Math.round((fgm / fga) * 100) : 0;
  const ftPct = fta > 0 ? Math.round((ftm / fta) * 100) : 0;
  return {
    pts,
    fgm,
    fga,
    fgPct,
    ftm,
    fta,
    ftPct,
    oreb: Math.max(0, stats.oreb),
    dreb: Math.max(0, stats.dreb),
    reb: Math.max(0, stats.oreb) + Math.max(0, stats.dreb),
    tov: Math.max(0, stats.tov),
    ast: Math.max(0, stats.ast),
    stl: Math.max(0, stats.stl),
    blk: Math.max(0, stats.blk)
  };
}

function pointsDeltaFromDeltas(deltas) {
  if (!deltas) return 0;
  return (deltas.fg2m || 0) * 2 + (deltas.fg3m || 0) * 3 + (deltas.ftm || 0) + (deltas.manualPts || 0);
}

function spawnFloatCue(anchorEl, text, variant = "") {
  if (!anchorEl || !text) return;
  const rect = anchorEl.getBoundingClientRect();
  const cue = document.createElement("span");
  cue.className = `stat-float-cue${variant ? ` stat-float-cue--${variant}` : ""}`;
  cue.textContent = text;
  cue.setAttribute("aria-hidden", "true");
  const cx = Math.max(46, Math.min(window.innerWidth - 46, rect.left + rect.width / 2));
  const cy = Math.max(24, rect.top - 4);
  cue.style.left = `${cx}px`;
  cue.style.top = `${cy}px`;
  document.body.appendChild(cue);
  cue.addEventListener("animationend", () => cue.remove(), { once: true });
  setTimeout(() => cue.remove(), 800);
}

function formatClock(ts) {
  return new Date(ts).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit"
  });
}

// ---------------------------------------------------------------------------
// 1-TAP STAT & SCORE ACTIONS + FULL-HISTORY UNDO
// ---------------------------------------------------------------------------
function recordAction(teamKey, label, deltas, { anchorEl = null, cueText = null, cueVariant = "" } = {}) {
  if (!sheetState || isLocked()) return;
  const s = sheetState.teams[teamKey];
  if (!s) return;

  const half = sheetState.activeHalf === 2 ? 2 : 1;
  if (!sheetState.halves) {
    sheetState.halves = sanitizeHalves(null, sheetState.teams);
  }

  Object.entries(deltas).forEach(([k, v]) => {
    s[k] = k === "manualPts" ? s[k] + v : Math.max(0, s[k] + v);
  });

  const ptsDelta = pointsDeltaFromDeltas(deltas);
  if (ptsDelta !== 0 && Array.isArray(sheetState.halves[teamKey])) {
    sheetState.halves[teamKey][half - 1] = Math.max(0, (sheetState.halves[teamKey][half - 1] || 0) + ptsDelta);
  }

  const aPts = deriveTotals(sheetState.teams.alcott).pts;
  const oPts = deriveTotals(sheetState.teams.away).pts;

  sheetState.history.push({
    team: teamKey,
    half,
    label,
    deltas,
    ptsDelta,
    score: `${aPts}–${oPts}`,
    ts: Date.now()
  });

  if (sheetState.history.length > 300) {
    sheetState.history.shift();
  }

  if (anchorEl && cueText) {
    spawnFloatCue(anchorEl, cueText, cueVariant);
  }
  if (navigator.vibrate) {
    try { navigator.vibrate(10); } catch { /* ignore */ }
  }

  saveGameState();
  renderAll();
}

function setActiveHalf(half) {
  if (!sheetState || isLocked()) return;
  const next = half === 2 ? 2 : 1;
  if (sheetState.activeHalf === next) return;
  sheetState.activeHalf = next;
  saveGameState();
  renderAll();
  showToast(`Switched to ${next === 1 ? "1st" : "2nd"} Half`);
}

function applyStatAction(act, anchorEl = null) {
  if (!sheetState || isLocked()) return;
  const teamKey = activeTeam;
  const s = sheetState.teams[teamKey];
  const t = deriveTotals(s);

  switch (act) {
    case "pts_add":
      recordAction(teamKey, "Score +1", { manualPts: 1 }, { anchorEl, cueText: "+1 PT", cueVariant: "score" });
      break;
    case "pts_sub":
      if (t.pts <= 0) return;
      recordAction(teamKey, "Score −1", { manualPts: -1 }, { anchorEl, cueText: "−1 PT", cueVariant: "sub" });
      break;
    case "fg2":
      recordAction(teamKey, "2PT Make (+2)", { fg2m: 1 }, { anchorEl, cueText: "+2 PTS", cueVariant: "score" });
      break;
    case "fg3":
      recordAction(teamKey, "3PT Make (+3)", { fg3m: 1 }, { anchorEl, cueText: "+3 PTS", cueVariant: "score" });
      break;
    case "fg_miss":
      recordAction(teamKey, "Missed FG", { fgMiss: 1 }, { anchorEl, cueText: "MISS FG", cueVariant: "miss" });
      break;
    case "ft_make":
      recordAction(teamKey, "FT Make (+1)", { ftm: 1 }, { anchorEl, cueText: "FT +1", cueVariant: "score" });
      break;
    case "ft_miss":
      recordAction(teamKey, "Missed FT", { ftMiss: 1 }, { anchorEl, cueText: "MISS FT", cueVariant: "miss" });
      break;
    case "oreb_add":
      recordAction(teamKey, "Off Reb (+1)", { oreb: 1 }, { anchorEl, cueText: "OFF REB +1" });
      break;
    case "oreb_sub":
      if (s.oreb <= 0) return;
      recordAction(teamKey, "Off Reb −1", { oreb: -1 }, { anchorEl, cueText: "OFF REB −1", cueVariant: "sub" });
      break;
    case "dreb_add":
      recordAction(teamKey, "Def Reb (+1)", { dreb: 1 }, { anchorEl, cueText: "DEF REB +1" });
      break;
    case "dreb_sub":
      if (s.dreb <= 0) return;
      recordAction(teamKey, "Def Reb −1", { dreb: -1 }, { anchorEl, cueText: "DEF REB −1", cueVariant: "sub" });
      break;
    case "tov_add":
      recordAction(teamKey, "Turnover (+1)", { tov: 1 }, { anchorEl, cueText: "TOV +1", cueVariant: "tov" });
      break;
    case "tov_sub":
      if (s.tov <= 0) return;
      recordAction(teamKey, "Turnover −1", { tov: -1 }, { anchorEl, cueText: "TOV −1", cueVariant: "sub" });
      break;
    case "ast_add":
      recordAction(teamKey, "Assist (+1)", { ast: 1 }, { anchorEl, cueText: "AST +1" });
      break;
    case "ast_sub":
      if (s.ast <= 0) return;
      recordAction(teamKey, "Assist −1", { ast: -1 }, { anchorEl, cueText: "AST −1", cueVariant: "sub" });
      break;
    case "stl_add":
      recordAction(teamKey, "Steal (+1)", { stl: 1 }, { anchorEl, cueText: "STL +1" });
      break;
    case "stl_sub":
      if (s.stl <= 0) return;
      recordAction(teamKey, "Steal −1", { stl: -1 }, { anchorEl, cueText: "STL −1", cueVariant: "sub" });
      break;
    case "blk_add":
      recordAction(teamKey, "Block (+1)", { blk: 1 }, { anchorEl, cueText: "BLK +1" });
      break;
    case "blk_sub":
      if (s.blk <= 0) return;
      recordAction(teamKey, "Block −1", { blk: -1 }, { anchorEl, cueText: "BLK −1", cueVariant: "sub" });
      break;
    default:
      break;
  }
}

function adjustTeamScoreDirect(teamKey, delta, anchorEl = null) {
  if (!sheetState || isLocked()) return;
  const s = sheetState.teams[teamKey];
  if (!s) return;
  const curPts = deriveTotals(s).pts;
  if (delta < 0 && curPts <= 0) return;
  const label = delta > 0 ? `Score +${delta}` : `Score −${Math.abs(delta)}`;
  recordAction(teamKey, label, { manualPts: delta }, {
    anchorEl,
    cueText: delta > 0 ? `+${delta} PT` : `−${Math.abs(delta)} PT`,
    cueVariant: delta > 0 ? "score" : "sub"
  });
}

function undoLast() {
  if (!sheetState || isLocked() || !sheetState.history.length) return;
  const last = sheetState.history.pop();
  const s = sheetState.teams[last.team];

  if (s && last.deltas) {
    Object.entries(last.deltas).forEach(([k, v]) => {
      s[k] = k === "manualPts" ? s[k] - v : Math.max(0, s[k] - v);
    });
  }
  const pDelta = Number.isFinite(last.ptsDelta) ? last.ptsDelta : pointsDeltaFromDeltas(last.deltas);
  const hIdx = (last.half === 2 ? 2 : 1) - 1;
  if (pDelta !== 0 && sheetState.halves && Array.isArray(sheetState.halves[last.team])) {
    sheetState.halves[last.team][hIdx] = Math.max(0, (sheetState.halves[last.team][hIdx] || 0) - pDelta);
  }

  saveGameState();
  renderAll();
  const who = last.team === "alcott" ? "Alcott" : (currentOppMeta?.school || "Away");
  showToast(`Undid ${who}: ${last.label}`);
}

// ---------------------------------------------------------------------------
// FINISH GAME + VISUAL-ONLY WHISTLE ANIMATION + 48H GRACE LOCK
// ---------------------------------------------------------------------------
function playWhistleAnimation() {
  const overlay = document.getElementById("whistleOverlay");
  if (!overlay) return;
  overlay.classList.remove("is-playing");
  // Force reflow so rapid replays restart cleanly
  void overlay.offsetWidth;
  overlay.classList.add("is-playing");
  clearTimeout(whistleTimer);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  whistleTimer = setTimeout(() => {
    overlay.classList.remove("is-playing");
  }, reduced ? 650 : 1200);
}

function finishGame() {
  if (!sheetState || sheetState.completedAt) return;
  sheetState.completedAt = Date.now();
  saveGameState();
  renderAll();
  playWhistleAnimation();
  showToast("Game complete · Timestamp saved");
}

function reopenGame() {
  if (!sheetState || isLocked()) return;
  sheetState.completedAt = null;
  saveGameState();
  renderAll();
  showToast("Game reopened for editing");
}

function resetGame() {
  if (!sheetState || !currentGame || isLocked()) return;
  const ok = confirm(`Reset all stats for Alcott vs ${currentGame.opponent}?`);
  if (!ok) return;
  sheetState = createEmptyState(currentGame);
  saveGameState({ publish: false });
  if (isLiveMode && window.AlcottLive?.isAuthorized()) {
    window.AlcottLive.clearLiveGame(currentGame.id);
  }
  renderAll();
  showToast("Game stats reset");
}

async function copyStats() {
  if (!sheetState || !currentGame) return;
  const aS = sheetState.teams.alcott;
  const oS = sheetState.teams.away;
  const aT = deriveTotals(aS);
  const oT = deriveTotals(oS);

  const oppFull = currentOppMeta
    ? `${currentOppMeta.school} ${currentOppMeta.mascot}`.toUpperCase()
    : currentGame.opponent.toUpperCase();

  const gameDateStr = currentGame.tbd
    ? "Date & Time TBC"
    : fmtDate(currentGame.start, {
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit"
      });

  const completedStr = sheetState.completedAt
    ? new Intl.DateTimeFormat("en-US", {
        timeZone: TIMEZONE,
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit"
      }).format(new Date(sheetState.completedAt))
    : "In Progress";

  const formatTeamBlock = (title, s, t) => [
    title,
    `Points: ${t.pts}`,
    `Field Goals: ${t.fgm}/${t.fga} (${t.fgPct}%)`,
    `3-Pointers: ${s.fg3m}`,
    `Free Throws: ${t.ftm}/${t.fta} (${t.ftPct}%)`,
    `Rebounds: ${t.reb} (Off: ${t.oreb}, Def: ${t.dreb})`,
    `Turnovers: ${t.tov}`,
    `Assists: ${t.ast}`,
    `Steals: ${t.stl}`,
    `Blocks: ${t.blk}`
  ].join("\n");

  const halves = sanitizeHalves(sheetState.halves, sheetState.teams);
  const fullText = [
    `ALCOTT WILDCATS vs ${oppFull}`,
    `Game Date: ${gameDateStr}`,
    `Completed at: ${completedStr}`,
    `Score: Alcott ${aT.pts} - ${currentGame.opponent} ${oT.pts}`,
    `1st Half: Alcott ${halves.alcott[0]} - ${currentGame.opponent} ${halves.away[0]} | 2nd Half: Alcott ${halves.alcott[1]} - ${currentGame.opponent} ${halves.away[1]}`,
    "",
    formatTeamBlock("ALCOTT WILDCATS", aS, aT),
    "",
    formatTeamBlock(oppFull, oS, oT)
  ].join("\n");
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(fullText);
    } else {
      fallbackCopy(fullText);
    }
    showToast("Copied stats summary!");
  } catch {
    try {
      fallbackCopy(fullText);
      showToast("Copied stats summary!");
    } catch {
      showToast("Copy failed — try again");
    }
  }
}

function fallbackCopy(text) {
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.setAttribute("readonly", "");
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.select();
  document.execCommand("copy");
  ta.remove();
}

// ---------------------------------------------------------------------------
// RENDER
// ---------------------------------------------------------------------------
function setRowState(rowKey, { hit = false, warn = false }) {
  const row = document.querySelector(`.stat-row[data-row="${rowKey}"]`);
  if (!row) return;
  row.classList.toggle("is-hit", hit && !warn);
  row.classList.toggle("is-warn", warn);
}

function renderAll() {
  if (!sheetState || !currentGame || !currentOppMeta) return;

  const alcottTotals = deriveTotals(sheetState.teams.alcott);
  const awayTotals = deriveTotals(sheetState.teams.away);
  const activeTotals = activeTeam === "alcott" ? alcottTotals : awayTotals;
  const activeMeta = activeTeam === "alcott" ? ALCOTT_META : currentOppMeta;
  const lock = getLockStatus(sheetState);
  const locked = lock.mode === "locked";

  // Symmetrical Dual Scoreboard
  document.getElementById("alcottScore").textContent = alcottTotals.pts;
  document.getElementById("awayScore").textContent = awayTotals.pts;

  const cardAlcott = document.getElementById("cardAlcott");
  const cardAway = document.getElementById("cardAway");
  cardAlcott.classList.toggle("is-active", activeTeam === "alcott");
  cardAlcott.setAttribute("aria-pressed", String(activeTeam === "alcott"));
  cardAway.classList.toggle("is-active", activeTeam === "away");
  cardAway.setAttribute("aria-pressed", String(activeTeam === "away"));

  // Dynamic Team-Themed Tile colors, watermark & header
  const tile = document.getElementById("teamSheetTile");
  tile.style.setProperty("--tile-primary", activeMeta.primary);
  tile.style.setProperty("--tile-dark", activeMeta.dark);
  tile.style.setProperty("--tile-accent", activeMeta.accent);
  tile.style.setProperty("--tile-glow", activeMeta.glow);

  document.getElementById("tileWatermark").src = activeMeta.img;
  const tileMascot = document.getElementById("tileMascot");
  tileMascot.src = activeMeta.img;
  tileMascot.classList.toggle("team-crest--alcott", activeTeam === "alcott");
  document.getElementById("tileTeamTitle").textContent =
    `${activeMeta.school} ${activeMeta.mascot}`.toUpperCase();

  // Active team's 8 stat rows (points live on the scoreboard cards above)
  document.getElementById("valFgPct").textContent = `${activeTotals.fgPct}%`;
  document.getElementById("valFgFrac").textContent = `${activeTotals.fgm}/${activeTotals.fga}`;
  document.getElementById("valFtPct").textContent = `${activeTotals.ftPct}%`;
  document.getElementById("valFtFrac").textContent = `${activeTotals.ftm}/${activeTotals.fta}`;
  document.getElementById("valOreb").textContent = activeTotals.oreb;
  document.getElementById("valDreb").textContent = activeTotals.dreb;
  document.getElementById("valTov").textContent = activeTotals.tov;
  document.getElementById("valAst").textContent = activeTotals.ast;
  document.getElementById("valStl").textContent = activeTotals.stl;
  document.getElementById("valBlk").textContent = activeTotals.blk;

  const halves = sanitizeHalves(sheetState.halves, sheetState.teams);
  const aHalvesEl = document.getElementById("alcottHalves");
  const oHalvesEl = document.getElementById("awayHalves");
  if (aHalvesEl) aHalvesEl.textContent = `1H ${halves.alcott[0]} · 2H ${halves.alcott[1]}`;
  if (oHalvesEl) oHalvesEl.textContent = `1H ${halves.away[0]} · 2H ${halves.away[1]}`;

  const curHalf = sheetState.activeHalf === 2 ? 2 : 1;
  const btnH1 = document.getElementById("btnHalf1");
  const btnH2 = document.getElementById("btnHalf2");
  if (btnH1) {
    btnH1.classList.toggle("is-active", curHalf === 1);
    btnH1.setAttribute("aria-pressed", String(curHalf === 1));
    btnH1.disabled = locked;
  }
  if (btnH2) {
    btnH2.classList.toggle("is-active", curHalf === 2);
    btnH2.setAttribute("aria-pressed", String(curHalf === 2));
    btnH2.disabled = locked;
  }

  // 2x Hardwood Court Game Complete / 48-Hour Grace / Lock Banner
  const banner = document.getElementById("statusBanner");
  const titleEl = document.getElementById("statusBannerTitle");
  const detailEl = document.getElementById("statusBannerDetail");
  const scoreEl = document.getElementById("statusBannerScore");
  const noteEl = document.getElementById("statusBannerNote");
  const badge = document.getElementById("gameStateBadge");
  const finishBtn = document.getElementById("btnFinishGame");
  const resetBtn = document.getElementById("btnResetGame");

  scoreEl.textContent = `ALCOTT ${alcottTotals.pts} — ${currentOppMeta.school.toUpperCase()} ${awayTotals.pts}`;

  if (lock.mode === "live") {
    banner.classList.add("is-hidden");
    banner.classList.remove("is-locked");
    badge.textContent = "LIVE";
    badge.className = "team-sheet-tile__state";
    finishBtn.textContent = "FINISH GAME";
    finishBtn.disabled = false;
    resetBtn.disabled = false;
  } else {
    banner.classList.remove("is-hidden", "is-locked");
    titleEl.textContent = "GAME COMPLETE";
    detailEl.textContent = `Completed ${formatCompletedStamp(sheetState.completedAt)}`;
    noteEl.textContent = "Timestamp saved. Tap REOPEN anytime to edit stats.";
    badge.textContent = "FINAL";
    badge.className = "team-sheet-tile__state is-complete";
    finishBtn.textContent = "FINISHED";
    finishBtn.disabled = true;
    resetBtn.disabled = false;
  }

  document.getElementById("statList").classList.toggle("is-locked", locked);
  document.querySelectorAll(".tap-btn, .score-step-btn").forEach((btn) => {
    btn.disabled = locked;
  });
  document.getElementById("btnUndo").disabled = locked || sheetState.history.length === 0;

  // Play-by-Play History
  renderPlayByPlay();
}

function renderPlayByPlay() {
  const count = sheetState.history.length;
  document.getElementById("pbpCountPill").textContent = `${count} PLAY${count === 1 ? "" : "S"}`;

  const list = document.getElementById("pbpList");
  if (!count) {
    list.innerHTML = `<li class="pbp-empty">No plays logged yet. Tap any stat above to start.</li>`;
    return;
  }

  const oppShort = (currentOppMeta?.school || "AWAY").toUpperCase();
  list.innerHTML = sheetState.history
    .slice()
    .reverse()
    .map((h) => {
      const isAlcott = h.team === "alcott";
      const pillCls = isAlcott ? "pbp-team-pill--alcott" : "pbp-team-pill--away";
      const pillTxt = isAlcott ? "ALCOTT" : oppShort;
      const halfTag = h.half === 2 ? "2H" : "1H";
      return `
        <li class="pbp-row">
          <span class="pbp-half-pill">${halfTag}</span>
          <span class="pbp-team-pill ${pillCls}">${escapeHTML(pillTxt)}</span>
          <span class="pbp-action">${escapeHTML(h.label)}</span>
          <span class="pbp-score">${escapeHTML(h.score || "0–0")}</span>
          <span class="pbp-time">${escapeHTML(formatClock(h.ts))}</span>
        </li>`;
    })
    .join("");
}

// ---------------------------------------------------------------------------
// EVENTS & TIMER
// ---------------------------------------------------------------------------
function wireControls() {
  document.getElementById("gameSelect").addEventListener("change", (e) => {
    selectGame(e.target.value, { updateUrl: true });
  });

  // Dual-team scoreboard switcher cards
  ["cardAlcott", "cardAway"].forEach((id) => {
    const card = document.getElementById(id);
    card.addEventListener("click", () => setActiveTeam(card.dataset.team));
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        setActiveTeam(card.dataset.team);
      }
    });
  });

  // Direct score +/- buttons inside scoreboard cards (do NOT switch active team)
  document.querySelectorAll("[data-score-team]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      adjustTeamScoreDirect(btn.dataset.scoreTeam, Number(btn.dataset.scoreDelta), btn);
    });
  });

  // 1ST / 2ND Half toggle buttons
  document.getElementById("btnHalf1")?.addEventListener("click", () => setActiveHalf(1));
  document.getElementById("btnHalf2")?.addEventListener("click", () => setActiveHalf(2));

  // 8-row stat pad
  document.getElementById("statList").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-act]");
    if (!btn || btn.disabled) return;
    applyStatAction(btn.dataset.act, btn);
  });

  document.getElementById("modeBadgeBtn").addEventListener("click", handleModeBadgeClick);
  document.getElementById("btnUndo").addEventListener("click", undoLast);
  document.getElementById("btnFinishGame").addEventListener("click", finishGame);
  document.getElementById("btnReopenGame").addEventListener("click", reopenGame);
  document.getElementById("btnCopyStats").addEventListener("click", copyStats);
  document.getElementById("btnResetGame").addEventListener("click", resetGame);
}

function startGraceTicker() {
  if (graceTicker) clearInterval(graceTicker);
  graceTicker = setInterval(() => {
    if (sheetState && sheetState.completedAt) {
      renderAll();
    }
  }, 30000);
}

function showToast(msg) {
  const el = document.getElementById("sheetToast");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("is-visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.classList.remove("is-visible");
  }, 2000);
}
