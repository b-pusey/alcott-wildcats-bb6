// ============================================================================
// ALCOTT WILDCATS — Practical 1-Tap Team Stat Sheet v2 (DEV ONLY)
// Zero Youth PII: Team-level aggregate stats only (no player data stored)
// ============================================================================

const STORAGE_PREFIX = "alcott_team_sheet_v2_";
const GRACE_MS = 24 * 60 * 60 * 1000;

let gamesList = [];
let currentGame = null;
let sheetState = null;
let toastTimer = null;
let graceTicker = null;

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
// GAME SELECTION & LOCALSTORAGE AUTO-SAVE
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

function emptyStats() {
  return {
    fg2m: 0,
    fg3m: 0,
    fgMiss: 0,
    ftm: 0,
    ftMiss: 0,
    manualPts: 0,
    reb: 0,
    tov: 0,
    ast: 0,
    stl: 0,
    putbacks: 0
  };
}

function createEmptyState(game) {
  return {
    version: 2,
    gameId: game.id,
    opponent: game.opponent,
    oppPts: typeof game.scoreAgainst === "number" ? game.scoreAgainst : 0,
    stats: emptyStats(),
    history: [],
    completedAt: null,
    updatedAt: Date.now()
  };
}

function loadGameState(game) {
  try {
    const raw = localStorage.getItem(storageKey(game.id));
    if (!raw) return createEmptyState(game);
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return createEmptyState(game);
    const s = { ...emptyStats(), ...(parsed.stats || {}) };
    return {
      version: 2,
      gameId: game.id,
      opponent: game.opponent,
      oppPts: Number.isFinite(parsed.oppPts) ? Math.max(0, parsed.oppPts) : 0,
      stats: s,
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
    if (badge) {
      badge.textContent = "SAVED";
    }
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
    if ((p.history && p.history.length > 0) || p.oppPts > 0) return "● ";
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
  sheetState = loadGameState(game);

  document.getElementById("oppNameLabel").textContent = game.opponent.toUpperCase();

  if (updateUrl) {
    const u = new URL(location.href);
    u.searchParams.set("game", game.id);
    u.searchParams.delete("id");
    history.replaceState(null, "", u.pathname + u.search);
  }

  renderAll();
}

// ---------------------------------------------------------------------------
// DERIVED METRICS
// ---------------------------------------------------------------------------
function deriveTotals(stats) {
  const fgm = stats.fg2m + stats.fg3m;
  const fga = fgm + stats.fgMiss;
  const ftm = stats.ftm;
  const fta = ftm + stats.ftMiss;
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
    reb: stats.reb,
    tov: stats.tov,
    ast: stats.ast,
    stl: stats.stl,
    putbacks: stats.putbacks
  };
}

// ---------------------------------------------------------------------------
// 1-TAP STAT ACTIONS & UNDO
// ---------------------------------------------------------------------------
function applyStatAction(act) {
  if (!sheetState || isLocked()) return;
  const s = sheetState.stats;
  const t = deriveTotals(s);
  let entry = null;

  switch (act) {
    case "pts_add":
      entry = { label: "PTS +1", deltas: { manualPts: 1 } };
      break;
    case "pts_sub":
      if (t.pts <= 0) return;
      entry = { label: "PTS −1", deltas: { manualPts: -1 } };
      break;
    case "fg2":
      entry = { label: "2PT MAKE (+2)", deltas: { fg2m: 1 } };
      break;
    case "fg3":
      entry = { label: "3PT MAKE (+3)", deltas: { fg3m: 1 } };
      break;
    case "fg_miss":
      entry = { label: "FG MISS", deltas: { fgMiss: 1 } };
      break;
    case "ft_make":
      entry = { label: "FT MAKE (+1)", deltas: { ftm: 1 } };
      break;
    case "ft_miss":
      entry = { label: "FT MISS", deltas: { ftMiss: 1 } };
      break;
    case "reb_add":
      entry = { label: "REB +1", deltas: { reb: 1 } };
      break;
    case "reb_sub":
      if (s.reb <= 0) return;
      entry = { label: "REB −1", deltas: { reb: -1 } };
      break;
    case "tov_add":
      entry = { label: "TO +1", deltas: { tov: 1 } };
      break;
    case "tov_sub":
      if (s.tov <= 0) return;
      entry = { label: "TO −1", deltas: { tov: -1 } };
      break;
    case "ast_add":
      entry = { label: "AST +1", deltas: { ast: 1 } };
      break;
    case "ast_sub":
      if (s.ast <= 0) return;
      entry = { label: "AST −1", deltas: { ast: -1 } };
      break;
    case "stl_add":
      entry = { label: "STL +1", deltas: { stl: 1 } };
      break;
    case "stl_sub":
      if (s.stl <= 0) return;
      entry = { label: "STL −1", deltas: { stl: -1 } };
      break;
    case "put_add":
      // 1-tap combo: Putback +1, Rebound +1, FG2 Made +1 (auto updates FG% & Points!)
      entry = { label: "PUTBACK (+1 REB · +2 FG)", deltas: { putbacks: 1, reb: 1, fg2m: 1 } };
      break;
    case "put_sub":
      if (s.putbacks <= 0) return;
      entry = { label: "PUTBACK −1", deltas: { putbacks: -1 } };
      break;
    default:
      return;
  }

  Object.entries(entry.deltas).forEach(([k, v]) => {
    s[k] = k === "manualPts" ? s[k] + v : Math.max(0, s[k] + v);
  });

  sheetState.history.push(entry);
  if (sheetState.history.length > 250) {
    sheetState.history.shift();
  }

  saveGameState();
  renderAll();
}

function adjustOpponent(delta) {
  if (!sheetState || isLocked()) return;
  const prev = sheetState.oppPts || 0;
  const next = Math.max(0, prev + delta);
  const actual = next - prev;
  if (actual === 0) return;

  sheetState.oppPts = next;
  sheetState.history.push({
    label: `OPP ${actual > 0 ? `+${actual}` : actual}`,
    oppDelta: actual
  });
  saveGameState();
  renderAll();
}

function undoLast() {
  if (!sheetState || isLocked() || !sheetState.history.length) return;
  const last = sheetState.history.pop();
  const s = sheetState.stats;

  if (last.deltas) {
    Object.entries(last.deltas).forEach(([k, v]) => {
      s[k] = k === "manualPts" ? s[k] - v : Math.max(0, s[k] - v);
    });
  }
  if (typeof last.oppDelta === "number") {
    sheetState.oppPts = Math.max(0, (sheetState.oppPts || 0) - last.oppDelta);
  }

  saveGameState();
  renderAll();
  showToast(`Undid ${last.label}`);
}

function finishGame() {
  if (!sheetState || isLocked() || sheetState.completedAt) return;
  sheetState.completedAt = Date.now();
  saveGameState();
  renderAll();
  showToast("Game complete · 24h edit window started");
}

function reopenGame() {
  if (!sheetState || isLocked()) return;
  sheetState.completedAt = null;
  saveGameState();
  renderAll();
  showToast("Game reopened");
}

function resetGame() {
  if (!sheetState || !currentGame || isLocked()) return;
  const ok = confirm(`Reset all stats for vs. ${currentGame.opponent}?`);
  if (!ok) return;
  sheetState = createEmptyState(currentGame);
  saveGameState();
  renderAll();
  showToast("Game stats reset");
}

async function copyStats() {
  if (!sheetState || !currentGame) return;
  const s = sheetState.stats;
  const t = deriveTotals(s);
  const d = fmtDate(currentGame.start, { month: "short", day: "numeric", year: "numeric" });

  const readable = [
    `Alcott Wildcats vs ${currentGame.opponent} (${d})`,
    `Score: Alcott ${t.pts} – ${currentGame.opponent} ${sheetState.oppPts || 0}`,
    `FG: ${t.fgm}/${t.fga} (${t.fgPct}%) | 3PT: ${s.fg3m} | FT: ${t.ftm}/${t.fta} (${t.ftPct}%)`,
    `REB: ${t.reb} | TO: ${t.tov} | AST: ${t.ast} | STL: ${t.stl} | PUTBACKS: ${t.putbacks}`
  ].join("\n");

  const jsonPayload = {
    gameId: currentGame.id,
    opponent: currentGame.opponent,
    alcottPts: t.pts,
    oppPts: sheetState.oppPts || 0,
    completedAt: sheetState.completedAt ? new Date(sheetState.completedAt).toISOString() : null,
    team: {
      pts: t.pts,
      fgm: t.fgm,
      fga: t.fga,
      fg2m: s.fg2m,
      tpm: s.fg3m,
      ftm: t.ftm,
      fta: t.fta,
      reb: t.reb,
      tov: t.tov,
      ast: t.ast,
      stl: t.stl,
      putbacks: t.putbacks
    }
  };

  const fullText = `${readable}\n\n${JSON.stringify(jsonPayload, null, 2)}`;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(fullText);
    } else {
      fallbackCopy(fullText);
    }
    showToast("Copied team stats to clipboard!");
  } catch {
    try {
      fallbackCopy(fullText);
      showToast("Copied team stats to clipboard!");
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
  if (!sheetState || !currentGame) return;
  const t = deriveTotals(sheetState.stats);
  const lock = getLockStatus(sheetState);
  const locked = lock.mode === "locked";

  // Top score strip
  document.getElementById("alcottScore").textContent = t.pts;
  document.getElementById("oppScore").textContent = sheetState.oppPts || 0;

  // 8 stat rows live totals
  document.getElementById("valPts").textContent = t.pts;
  document.getElementById("valFgPct").textContent = `${t.fgPct}%`;
  document.getElementById("valFgFrac").textContent = `${t.fgm}/${t.fga}`;
  document.getElementById("valFtPct").textContent = `${t.ftPct}%`;
  document.getElementById("valFtFrac").textContent = `${t.ftm}/${t.fta}`;
  document.getElementById("valReb").textContent = t.reb;
  document.getElementById("valTov").textContent = t.tov;
  document.getElementById("valAst").textContent = t.ast;
  document.getElementById("valStl").textContent = t.stl;
  document.getElementById("valPut").textContent = t.putbacks;

  // Goal hit / warning highlights
  setRowState("pts", { hit: t.pts >= 30 });
  setRowState("fg", { hit: t.fga > 0 && t.fgPct >= 25 });
  setRowState("ft", { hit: t.fta > 0 && t.ftPct >= 45 });
  setRowState("reb", { hit: t.reb >= 20 });
  setRowState("tov", { hit: t.tov < 10 && sheetState.history.length > 0, warn: t.tov >= 10 });
  setRowState("ast", { hit: t.ast >= 10 });
  setRowState("stl", { hit: t.stl >= 10 });
  setRowState("put", { hit: t.putbacks >= 8 });

  // Grace period / lock banner & button states
  const banner = document.getElementById("statusBanner");
  const titleEl = document.getElementById("statusBannerTitle");
  const detailEl = document.getElementById("statusBannerDetail");
  const badge = document.getElementById("gameStateBadge");
  const finishBtn = document.getElementById("btnFinishGame");
  const resetBtn = document.getElementById("btnResetGame");

  if (lock.mode === "live") {
    banner.classList.add("is-hidden");
    banner.classList.remove("is-locked");
    badge.textContent = "LIVE";
    badge.className = "score-strip__vs";
    finishBtn.textContent = "FINISH GAME";
    finishBtn.disabled = false;
    resetBtn.disabled = false;
  } else if (lock.mode === "grace") {
    banner.classList.remove("is-hidden", "is-locked");
    titleEl.textContent = "GAME COMPLETE";
    detailEl.textContent = `· ${formatRemaining(lock.remainingMs)} left to edit`;
    badge.textContent = "FINAL";
    badge.className = "score-strip__vs is-complete";
    finishBtn.textContent = "FINISHED";
    finishBtn.disabled = true;
    resetBtn.disabled = false;
  } else {
    banner.classList.remove("is-hidden");
    banner.classList.add("is-locked");
    titleEl.textContent = "LOCKED · FINAL";
    detailEl.textContent = "· 24h edit window closed";
    badge.textContent = "LOCKED";
    badge.className = "score-strip__vs is-locked";
    finishBtn.textContent = "LOCKED";
    finishBtn.disabled = true;
    resetBtn.disabled = true;
  }

  document.getElementById("statList").classList.toggle("is-locked", locked);
  document.querySelectorAll(".tap-btn").forEach((btn) => {
    btn.disabled = locked;
  });
  document.getElementById("btnUndo").disabled = locked || sheetState.history.length === 0;
}

// ---------------------------------------------------------------------------
// EVENTS & TIMER
// ---------------------------------------------------------------------------
function wireControls() {
  document.getElementById("gameSelect").addEventListener("change", (e) => {
    selectGame(e.target.value, { updateUrl: true });
  });

  document.getElementById("statList").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-act]");
    if (!btn || btn.disabled) return;
    applyStatAction(btn.dataset.act);
  });

  document.querySelectorAll("[data-opp]").forEach((btn) => {
    btn.addEventListener("click", () => adjustOpponent(Number(btn.dataset.opp)));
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
