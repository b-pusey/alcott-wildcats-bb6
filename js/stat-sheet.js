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
    startGraceTicker();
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
    putbacks: 0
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
    history: [],
    completedAt: null,
    updatedAt: Date.now()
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
    return {
      version: 3,
      gameId: game.id,
      opponent: game.opponent,
      teams: {
        alcott: sanitizeTeamStats(parsed.teams?.alcott),
        away: sanitizeTeamStats(parsed.teams?.away)
      },
      history: Array.isArray(parsed.history) ? parsed.history : [],
      completedAt: Number.isFinite(parsed.completedAt) ? parsed.completedAt : null,
      updatedAt: Number.isFinite(parsed.updatedAt) ? parsed.updatedAt : Date.now()
    };
  } catch {
    return createEmptyState(game);
  }
}

function saveGameState() {
  if (!currentGame || !sheetState) return;
  sheetState.updatedAt = Date.now();
  try {
    localStorage.setItem(storageKey(currentGame.id), JSON.stringify(sheetState));
    const badge = document.getElementById("saveIndicator");
    if (badge) badge.textContent = "SAVED";
    refreshSelectorLabels();
  } catch {
    showToast("Storage full — tap COPY STATS to save");
  }
}

function getLockStatus(state) {
  if (!state || !state.completedAt) return { mode: "live", remainingMs: 0 };
  const elapsed = Date.now() - state.completedAt;
  if (elapsed >= GRACE_MS) return { mode: "locked", remainingMs: 0 };
  return { mode: "grace", remainingMs: GRACE_MS - elapsed };
}

function isLocked() {
  return getLockStatus(sheetState).mode === "locked";
}

function formatRemaining(ms) {
  const totalMin = Math.max(0, Math.ceil(ms / 60000));
  const hrs = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  return `${hrs}h ${String(mins).padStart(2, "0")}m`;
}

function getSavedBadge(gameId) {
  try {
    const raw = localStorage.getItem(storageKey(gameId));
    if (!raw) return "";
    const p = JSON.parse(raw);
    if (!p) return "";
    if (p.completedAt && Date.now() - p.completedAt >= GRACE_MS) return "🔒 ";
    if (p.completedAt) return "✓ ";
    if (p.history && p.history.length > 0) return "● ";
  } catch {
    // ignore
  }
  return "";
}

function populateGameSelector(games, selectedId) {
  const sel = document.getElementById("gameSelect");
  sel.innerHTML = games
    .map((g) => {
      const d = fmtDate(g.start, { month: "short", day: "numeric" });
      const tag = g.isScrimmage ? " [SCRIM]" : "";
      return `<option value="${escapeHTML(g.id)}"${g.id === selectedId ? " selected" : ""}>${getSavedBadge(g.id)}${escapeHTML(d)} · vs ${escapeHTML(g.opponent)}${tag}</option>`;
    })
    .join("");
}

function refreshSelectorLabels() {
  const sel = document.getElementById("gameSelect");
  if (!sel) return;
  Array.from(sel.options).forEach((opt) => {
    const g = gamesList.find((x) => x.id === opt.value);
    if (!g) return;
    const d = fmtDate(g.start, { month: "short", day: "numeric" });
    const tag = g.isScrimmage ? " [SCRIM]" : "";
    opt.textContent = `${getSavedBadge(g.id)}${d} · vs ${g.opponent}${tag}`;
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
    putbacks: Math.max(0, stats.putbacks)
  };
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
function recordAction(teamKey, label, deltas) {
  if (!sheetState || isLocked()) return;
  const s = sheetState.teams[teamKey];
  if (!s) return;

  Object.entries(deltas).forEach(([k, v]) => {
    s[k] = k === "manualPts" ? s[k] + v : Math.max(0, s[k] + v);
  });

  const aPts = deriveTotals(sheetState.teams.alcott).pts;
  const oPts = deriveTotals(sheetState.teams.away).pts;

  sheetState.history.push({
    team: teamKey,
    label,
    deltas,
    score: `${aPts}–${oPts}`,
    ts: Date.now()
  });

  if (sheetState.history.length > 300) {
    sheetState.history.shift();
  }

  saveGameState();
  renderAll();
}

function applyStatAction(act) {
  if (!sheetState || isLocked()) return;
  const teamKey = activeTeam;
  const s = sheetState.teams[teamKey];
  const t = deriveTotals(s);

  switch (act) {
    case "pts_add":
      recordAction(teamKey, "Score +1", { manualPts: 1 });
      break;
    case "pts_sub":
      if (t.pts <= 0) return;
      recordAction(teamKey, "Score −1", { manualPts: -1 });
      break;
    case "fg2":
      recordAction(teamKey, "2PT Make (+2)", { fg2m: 1 });
      break;
    case "fg3":
      recordAction(teamKey, "3PT Make (+3)", { fg3m: 1 });
      break;
    case "fg_miss":
      recordAction(teamKey, "Missed FG", { fgMiss: 1 });
      break;
    case "ft_make":
      recordAction(teamKey, "FT Make (+1)", { ftm: 1 });
      break;
    case "ft_miss":
      recordAction(teamKey, "Missed FT", { ftMiss: 1 });
      break;
    case "oreb_add":
      recordAction(teamKey, "Off Reb (+1)", { oreb: 1 });
      break;
    case "oreb_sub":
      if (s.oreb <= 0) return;
      recordAction(teamKey, "Off Reb −1", { oreb: -1 });
      break;
    case "dreb_add":
      recordAction(teamKey, "Def Reb (+1)", { dreb: 1 });
      break;
    case "dreb_sub":
      if (s.dreb <= 0) return;
      recordAction(teamKey, "Def Reb −1", { dreb: -1 });
      break;
    case "tov_add":
      recordAction(teamKey, "Turnover (+1)", { tov: 1 });
      break;
    case "tov_sub":
      if (s.tov <= 0) return;
      recordAction(teamKey, "Turnover −1", { tov: -1 });
      break;
    case "ast_add":
      recordAction(teamKey, "Assist (+1)", { ast: 1 });
      break;
    case "ast_sub":
      if (s.ast <= 0) return;
      recordAction(teamKey, "Assist −1", { ast: -1 });
      break;
    case "stl_add":
      recordAction(teamKey, "Steal (+1)", { stl: 1 });
      break;
    case "stl_sub":
      if (s.stl <= 0) return;
      recordAction(teamKey, "Steal −1", { stl: -1 });
      break;
    case "put_add":
      recordAction(teamKey, "Putback (+1)", { putbacks: 1 });
      break;
    case "put_sub":
      if (s.putbacks <= 0) return;
      recordAction(teamKey, "Putback −1", { putbacks: -1 });
      break;
    default:
      break;
  }
}

function adjustTeamScoreDirect(teamKey, delta) {
  if (!sheetState || isLocked()) return;
  const s = sheetState.teams[teamKey];
  if (!s) return;
  const curPts = deriveTotals(s).pts;
  if (delta < 0 && curPts <= 0) return;
  const label = delta > 0 ? `Score +${delta}` : `Score −${Math.abs(delta)}`;
  recordAction(teamKey, label, { manualPts: delta });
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
  if (!sheetState || isLocked() || sheetState.completedAt) return;
  sheetState.completedAt = Date.now();
  saveGameState();
  renderAll();
  playWhistleAnimation();
  showToast("Game complete · 48h edit window started");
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
  saveGameState();
  renderAll();
  showToast("Game stats reset");
}

async function copyStats() {
  if (!sheetState || !currentGame) return;
  const aS = sheetState.teams.alcott;
  const oS = sheetState.teams.away;
  const aT = deriveTotals(aS);
  const oT = deriveTotals(oS);
  const d = fmtDate(currentGame.start, { month: "short", day: "numeric", year: "numeric" });

  const readable = [
    `Alcott Wildcats vs ${currentGame.opponent} (${d})`,
    `FINAL SCORE: Alcott ${aT.pts} – ${currentGame.opponent} ${oT.pts}`,
    `ALCOTT: FG ${aT.fgm}/${aT.fga} (${aT.fgPct}%) | 3PT ${aS.fg3m} | FT ${aT.ftm}/${aT.fta} (${aT.ftPct}%) | REB ${aT.reb} (O:${aT.oreb}/D:${aT.dreb}) | TOV ${aT.tov} | AST ${aT.ast} | STL ${aT.stl} | PUT ${aT.putbacks}`,
    `${currentGame.opponent.toUpperCase()}: FG ${oT.fgm}/${oT.fga} (${oT.fgPct}%) | 3PT ${oS.fg3m} | FT ${oT.ftm}/${oT.fta} (${oT.ftPct}%) | REB ${oT.reb} (O:${oT.oreb}/D:${oT.dreb}) | TOV ${oT.tov} | AST ${oT.ast} | STL ${oT.stl} | PUT ${oT.putbacks}`
  ].join("\n");

  const jsonPayload = {
    gameId: currentGame.id,
    opponent: currentGame.opponent,
    completedAt: sheetState.completedAt ? new Date(sheetState.completedAt).toISOString() : null,
    alcott: {
      pts: aT.pts,
      fgm: aT.fgm,
      fga: aT.fga,
      fg2m: aS.fg2m,
      tpm: aS.fg3m,
      ftm: aT.ftm,
      fta: aT.fta,
      oreb: aT.oreb,
      dreb: aT.dreb,
      reb: aT.reb,
      tov: aT.tov,
      ast: aT.ast,
      stl: aT.stl,
      putbacks: aT.putbacks
    },
    away: {
      pts: oT.pts,
      fgm: oT.fgm,
      fga: oT.fga,
      fg2m: oS.fg2m,
      tpm: oS.fg3m,
      ftm: oT.ftm,
      fta: oT.fta,
      oreb: oT.oreb,
      dreb: oT.dreb,
      reb: oT.reb,
      tov: oT.tov,
      ast: oT.ast,
      stl: oT.stl,
      putbacks: oT.putbacks
    }
  };

  const fullText = `${readable}\n\n${JSON.stringify(jsonPayload, null, 2)}`;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(fullText);
    } else {
      fallbackCopy(fullText);
    }
    showToast("Copied dual-team stats to clipboard!");
  } catch {
    try {
      fallbackCopy(fullText);
      showToast("Copied dual-team stats to clipboard!");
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
  const rebGoalText = `TOT ${activeTotals.reb}/20+`;
  document.getElementById("goalOreb").textContent = rebGoalText;
  document.getElementById("goalDreb").textContent = rebGoalText;
  document.getElementById("valTov").textContent = activeTotals.tov;
  document.getElementById("valAst").textContent = activeTotals.ast;
  document.getElementById("valStl").textContent = activeTotals.stl;
  document.getElementById("valPut").textContent = activeTotals.putbacks;

  // Goal hit / warning highlights (applied to active team view)
  const teamHasHistory = sheetState.history.some((h) => h.team === activeTeam);
  setRowState("fg", { hit: activeTotals.fga > 0 && activeTotals.fgPct >= 25 });
  setRowState("ft", { hit: activeTotals.fta > 0 && activeTotals.ftPct >= 45 });
  setRowState("oreb", { hit: activeTotals.reb >= 20 });
  setRowState("dreb", { hit: activeTotals.reb >= 20 });
  setRowState("tov", { hit: activeTotals.tov < 10 && teamHasHistory, warn: activeTotals.tov >= 10 });
  setRowState("ast", { hit: activeTotals.ast >= 10 });
  setRowState("stl", { hit: activeTotals.stl >= 10 });
  setRowState("put", { hit: activeTotals.putbacks >= 8 });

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
  } else if (lock.mode === "grace") {
    banner.classList.remove("is-hidden", "is-locked");
    titleEl.textContent = "GAME COMPLETE";
    detailEl.textContent = `${formatRemaining(lock.remainingMs)} left to edit`;
    noteEl.textContent = "Final stats stay editable for 48 hours, then permanently lock.";
    badge.textContent = "FINAL";
    badge.className = "team-sheet-tile__state is-complete";
    finishBtn.textContent = "FINISHED";
    finishBtn.disabled = true;
    resetBtn.disabled = false;
  } else {
    banner.classList.remove("is-hidden");
    banner.classList.add("is-locked");
    titleEl.textContent = "LOCKED · FINAL";
    detailEl.textContent = "48h edit window closed";
    noteEl.textContent = "Final stats are permanently locked. Use COPY STATS to export.";
    badge.textContent = "LOCKED";
    badge.className = "team-sheet-tile__state is-locked";
    finishBtn.textContent = "LOCKED";
    finishBtn.disabled = true;
    resetBtn.disabled = true;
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
      return `
        <li class="pbp-row">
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
      adjustTeamScoreDirect(btn.dataset.scoreTeam, Number(btn.dataset.scoreDelta));
    });
  });

  // 8-row stat pad
  document.getElementById("statList").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-act]");
    if (!btn || btn.disabled) return;
    applyStatAction(btn.dataset.act);
  });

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
