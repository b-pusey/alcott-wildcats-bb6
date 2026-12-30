// ============================================================================
// ALCOTT WILDCATS — OFFICIAL STAT SHEET (SPLIT-ARENA DUAL-TEAM 1-TAP TRACKER)
// LOCAL mode (default) saves to this device only. ?scorer=<key> = ● LIVE mode,
// which publishes to Firestore liveGames/{gameId} for Game Day & Team Stats.
// ============================================================================

const STORAGE_PREFIX = "alcott_team_sheet_v3_";

let gamesList = [];
let currentGame = null;
let currentOppMeta = null;
let sheetState = null;
let toastTimer = null;
let isLiveMode = false;
let unsubLiveGame = null;
let pendingBackupPrompt = false;
let lastPublishedTs = 0;
let fireState = { alcott: false, away: false };
let whistleTimer = null;

function whenAlcottLiveReady(cb) {
  if (window.AlcottLive) cb(window.AlcottLive);
  else window.addEventListener("alcott-live-ready", () => cb(window.AlcottLive), { once: true });
}

function emptyTeamStats() {
  return {
    fg2m: 0, fg3m: 0, fgMiss: 0,
    ftm: 0, ftMiss: 0, manualPts: 0,
    oreb: 0, dreb: 0, tov: 0, ast: 0, stl: 0, blk: 0
  };
}

function sanitizeTeamStats(raw) {
  const base = emptyTeamStats();
  if (!raw || typeof raw !== "object") return base;
  Object.keys(base).forEach((k) => {
    const v = Number(raw[k]);
    if (Number.isFinite(v)) base[k] = k === "manualPts" ? v : Math.max(0, v);
  });
  return base;
}

function deriveTotals(stats) {
  const s = stats || emptyTeamStats();
  const fgm = Math.max(0, s.fg2m + s.fg3m);
  const fga = Math.max(0, fgm + s.fgMiss);
  const ftm = Math.max(0, s.ftm);
  const fta = Math.max(0, ftm + s.ftMiss);
  const pts = Math.max(0, s.fg2m * 2 + s.fg3m * 3 + ftm + s.manualPts);
  return {
    pts, fgm, fga,
    fgPct: fga > 0 ? Math.round((fgm / fga) * 100) : 0,
    ftm, fta,
    ftPct: fta > 0 ? Math.round((ftm / fta) * 100) : 0,
    oreb: Math.max(0, s.oreb),
    dreb: Math.max(0, s.dreb),
    reb: Math.max(0, s.oreb) + Math.max(0, s.dreb),
    tov: Math.max(0, s.tov),
    ast: Math.max(0, s.ast),
    stl: Math.max(0, s.stl),
    blk: Math.max(0, s.blk)
  };
}

function sanitizeHalves(rawHalves, teams) {
  const clamp = (v) => Math.max(0, Math.trunc(Number(v) || 0));
  if (
    rawHalves &&
    Array.isArray(rawHalves.alcott) && rawHalves.alcott.length === 2 &&
    Array.isArray(rawHalves.away) && rawHalves.away.length === 2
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

function createEmptyState(game) {
  return {
    version: 3,
    gameId: game.id,
    opponent: game.opponent,
    teams: { alcott: emptyTeamStats(), away: emptyTeamStats() },
    activeHalf: 1,
    halves: { alcott: [0, 0], away: [0, 0] },
    history: [],
    completedAt: null,
    updatedAt: Date.now()
  };
}

function loadGameState(game) {
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${game.id}`);
    if (!raw) return createEmptyState(game);
    const parsed = JSON.parse(raw);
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

function hasActivity(st) {
  if (!st) return false;
  if (st.completedAt || (st.history && st.history.length > 0)) return true;
  const a = deriveTotals(st.teams?.alcott);
  const o = deriveTotals(st.teams?.away);
  return a.pts > 0 || o.pts > 0 || a.fga > 0 || o.fga > 0 || a.reb > 0 || o.reb > 0;
}

function saveGameState({ publish = true } = {}) {
  if (!currentGame || !sheetState) return;
  sheetState.updatedAt = Date.now();
  try {
    localStorage.setItem(`${STORAGE_PREFIX}${currentGame.id}`, JSON.stringify(sheetState));
    refreshSelectorLabels();
  } catch {
    showToast("Storage full — tap COPY STATS");
  }
  if (publish && isLiveMode && window.AlcottLive?.isAuthorized()) {
    lastPublishedTs = sheetState.updatedAt;
    window.AlcottLive.publishGame(currentGame.id, sheetState).then((res) => {
      if (!res.ok) showToast(`Live sync error: ${res.error || "retry"}`);
    });
  }
}

function pickInitialGame(games) {
  if (!games.length) return null;
  const params = new URLSearchParams(location.search);
  const pid = params.get("game") || params.get("id");
  if (pid) {
    const m = games.find((g) => g.id === pid);
    if (m) return m;
  }
  const now = Date.now();
  return games.find((g) => new Date(g.end || g.start).getTime() >= now) || games[0];
}

// ✓ marks games that already have a finished stat sheet saved on this device
function getSavedBadge(gameId) {
  try {
    const p = JSON.parse(localStorage.getItem(`${STORAGE_PREFIX}${gameId}`) || "null");
    if (p && p.completedAt) return "✓ ";
  } catch {
    // ignore
  }
  return "";
}

function formatGameOption(g) {
  const d = g.tbd || !g.start ? "TBC" : fmtDate(g.start, { month: "numeric", day: "numeric" });
  return `${getSavedBadge(g.id)}${d} ${g.opponent}`;
}

function refreshSelectorLabels() {
  const sel = document.getElementById("gameSelect");
  if (!sel) return;
  Array.from(sel.options).forEach((opt) => {
    const g = gamesList.find((x) => x.id === opt.value);
    if (g) opt.textContent = formatGameOption(g);
  });
}

function formatStamp(ts) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: TIMEZONE,
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit"
  }).format(new Date(ts));
}

function applyOpponentTheme(opp) {
  const root = document.documentElement.style;
  root.setProperty("--away-primary", opp.primary || "#991b1b");
  root.setProperty("--away-dark", opp.dark || "#290c10");
  root.setProperty("--away-accent", opp.accent || "#facc15");
  root.setProperty("--away-glow", opp.glow || "rgba(239, 68, 68, 0.52)");
  document.getElementById("awaySchoolName").textContent = (opp.school || "OPPONENT").toUpperCase();
  const img = opp.img || "assets/wildcat-mascot.png";
  document.getElementById("awayCrest").src = img;
  const arenaWm = document.getElementById("arenaAwayWm");
  if (arenaWm) arenaWm.src = img;
}

function selectGame(gameId, { updateUrl = true } = {}) {
  const g = gamesList.find((x) => x.id === gameId) || gamesList[0];
  if (!g) return;
  currentGame = g;
  currentOppMeta = getOpponentMeta(g.opponent);
  sheetState = loadGameState(g);
  applyOpponentTheme(currentOppMeta);

  if (updateUrl) {
    const url = new URL(location.href);
    url.searchParams.set("game", g.id);
    history.replaceState(null, "", url.pathname + url.search);
  }

  // "← Game Day" links always point at the selected game's matchup page
  ["backToGameDay", "backToGameDayFoot"].forEach((id) => {
    const link = document.getElementById(id);
    if (link) link.href = `game.html?id=${encodeURIComponent(g.id)}`;
  });

  fireState = { alcott: false, away: false };
  renderAll();
  if (isLiveMode) startLiveSub({ offerBackupPromote: false });
}

// ---------------------------------------------------------------------------
// TRIPLE VISUAL TAP FEEDBACK (RISING TEXT + BUTTON GLOW POP + VALUE BUMP)
// ---------------------------------------------------------------------------
function triggerTapFeedback(anchorEl, text, variant, valElId) {
  if (anchorEl) {
    anchorEl.classList.remove("is-popped");
    void anchorEl.offsetWidth;
    anchorEl.classList.add("is-popped");
    setTimeout(() => anchorEl.classList.remove("is-popped"), 220);

    const rect = anchorEl.getBoundingClientRect();
    const cue = document.createElement("span");
    cue.className = `v2-float-cue${variant ? ` v2-float-cue--${variant}` : ""}`;
    cue.textContent = text;
    cue.setAttribute("aria-hidden", "true");
    const cx = Math.max(58, Math.min(window.innerWidth - 58, rect.left + rect.width / 2));
    const cy = Math.max(24, rect.top - 4);
    cue.style.left = `${cx}px`;
    cue.style.top = `${cy}px`;
    document.body.appendChild(cue);
    cue.addEventListener("animationend", () => cue.remove(), { once: true });
    setTimeout(() => cue.remove(), 820);
  }
  if (valElId) {
    const el = document.getElementById(valElId);
    if (el) {
      el.classList.remove("is-val-bump");
      void el.offsetWidth;
      el.classList.add("is-val-bump");
      setTimeout(() => el.classList.remove("is-val-bump"), 220);
    }
  }
  if (navigator.vibrate) {
    try { navigator.vibrate(10); } catch { /* ignore */ }
  }
}

function pointsDelta(deltas) {
  return (deltas.fg2m || 0) * 2 + (deltas.fg3m || 0) * 3 + (deltas.ftm || 0) + (deltas.manualPts || 0);
}

function recordAction(teamKey, label, deltas, { anchorEl, cueText, cueVariant, valElId } = {}) {
  if (!sheetState || sheetState.completedAt) return;
  const s = sheetState.teams[teamKey];
  if (!s) return;

  const half = sheetState.activeHalf === 2 ? 2 : 1;
  if (!sheetState.halves) sheetState.halves = sanitizeHalves(null, sheetState.teams);

  Object.entries(deltas).forEach(([k, v]) => {
    s[k] = k === "manualPts" ? s[k] + v : Math.max(0, s[k] + v);
  });

  const pDelta = pointsDelta(deltas);
  if (pDelta !== 0) {
    sheetState.halves[teamKey][half - 1] = Math.max(0, (sheetState.halves[teamKey][half - 1] || 0) + pDelta);
  }

  const aPts = deriveTotals(sheetState.teams.alcott).pts;
  const oPts = deriveTotals(sheetState.teams.away).pts;

  sheetState.history.push({
    team: teamKey,
    half,
    label,
    deltas,
    ptsDelta: pDelta,
    score: `${aPts}–${oPts}`,
    ts: Date.now()
  });
  if (sheetState.history.length > 300) sheetState.history.shift();

  saveGameState();
  renderAll();
  triggerTapFeedback(anchorEl, cueText, cueVariant, valElId);
}

function handleStatTap(teamKey, act, btn) {
  if (!sheetState || sheetState.completedAt) return;
  const pfx = teamKey === "alcott" ? "a" : "o";
  const scoreId = teamKey === "alcott" ? "alcottScore" : "awayScore";
  const teamVariant = teamKey === "alcott" ? "alcott" : "away";

  const map = {
    fg2: ["2PT Make (+2)", { fg2m: 1 }, "+2 PTS", "make", scoreId],
    fg3: ["3PT Make (+3)", { fg3m: 1 }, "+3 PTS", "make3", scoreId],
    fg_miss: ["Missed FG", { fgMiss: 1 }, "MISS FG", "miss", `${pfx}FgSub`],
    ft_make: ["FT Make (+1)", { ftm: 1 }, "FT +1", "make", scoreId],
    ft_miss: ["Missed FT", { ftMiss: 1 }, "MISS FT", "miss", `${pfx}FtSub`],
    oreb_add: ["Off Reb (+1)", { oreb: 1 }, "OFF REB +1", teamVariant, `${pfx}Oreb`],
    dreb_add: ["Def Reb (+1)", { dreb: 1 }, "DEF REB +1", teamVariant, `${pfx}Dreb`],
    tov_add: ["Turnover (+1)", { tov: 1 }, "TURNOVER +1", "tov", `${pfx}Tov`],
    ast_add: ["Assist (+1)", { ast: 1 }, "ASSIST +1", teamVariant, `${pfx}Ast`],
    stl_add: ["Steal (+1)", { stl: 1 }, "STEAL +1", teamVariant, `${pfx}Stl`],
    blk_add: ["Block (+1)", { blk: 1 }, "BLOCK +1", teamVariant, `${pfx}Blk`]
  };
  const cfg = map[act];
  if (!cfg) return;
  recordAction(teamKey, cfg[0], cfg[1], {
    anchorEl: btn,
    cueText: cfg[2],
    cueVariant: cfg[3],
    valElId: cfg[4]
  });
}

function adjustScore(teamKey, delta, btn) {
  if (!sheetState || sheetState.completedAt) return;
  const curPts = deriveTotals(sheetState.teams[teamKey]).pts;
  if (delta < 0 && curPts <= 0) return;
  const label = delta > 0 ? `Score +${delta}` : `Score −${Math.abs(delta)}`;
  const teamVariant = teamKey === "alcott" ? "alcott" : "away";
  recordAction(teamKey, label, { manualPts: delta }, {
    anchorEl: btn,
    cueText: delta > 0 ? "+1 PT" : "−1 PT",
    cueVariant: delta > 0 ? teamVariant : "sub",
    valElId: teamKey === "alcott" ? "alcottScore" : "awayScore"
  });
}

function undoLast() {
  if (!sheetState || sheetState.completedAt || !sheetState.history.length) return;
  const last = sheetState.history.pop();
  const s = sheetState.teams[last.team];
  if (s && last.deltas) {
    Object.entries(last.deltas).forEach(([k, v]) => {
      s[k] = k === "manualPts" ? s[k] - v : Math.max(0, s[k] - v);
    });
  }
  const pDelta = Number.isFinite(last.ptsDelta) ? last.ptsDelta : pointsDelta(last.deltas || {});
  const hIdx = (last.half === 2 ? 2 : 1) - 1;
  if (pDelta !== 0 && sheetState.halves?.[last.team]) {
    sheetState.halves[last.team][hIdx] = Math.max(0, (sheetState.halves[last.team][hIdx] || 0) - pDelta);
  }
  saveGameState();
  renderAll();
  const who = last.team === "alcott" ? "Alcott" : (currentOppMeta?.school || "Opp");
  showToast(`Undid ${who}: ${last.label}`);
}

// ---------------------------------------------------------------------------
// RENDER
// ---------------------------------------------------------------------------
function renderAll() {
  if (!sheetState) return;
  const a = deriveTotals(sheetState.teams.alcott);
  const o = deriveTotals(sheetState.teams.away);
  const halves = sanitizeHalves(sheetState.halves, sheetState.teams);
  const locked = Boolean(sheetState.completedAt);

  document.getElementById("alcottScore").textContent = a.pts;
  document.getElementById("awayScore").textContent = o.pts;
  document.getElementById("alcottHalves").textContent = `1H ${halves.alcott[0]} · 2H ${halves.alcott[1]}`;
  document.getElementById("awayHalves").textContent = `1H ${halves.away[0]} · 2H ${halves.away[1]}`;

  document.getElementById("aFgSub").textContent = `${a.fgm}/${a.fga} · ${a.fgPct}%`;
  document.getElementById("oFgSub").textContent = `${o.fgm}/${o.fga} · ${o.fgPct}%`;
  document.getElementById("aFtSub").textContent = `${a.ftm}/${a.fta} · ${a.ftPct}%`;
  document.getElementById("oFtSub").textContent = `${o.ftm}/${o.fta} · ${o.ftPct}%`;

  document.getElementById("aOreb").textContent = a.oreb;
  document.getElementById("oOreb").textContent = o.oreb;
  document.getElementById("aDreb").textContent = a.dreb;
  document.getElementById("oDreb").textContent = o.dreb;
  document.getElementById("aTov").textContent = a.tov;
  document.getElementById("oTov").textContent = o.tov;
  document.getElementById("aAst").textContent = a.ast;
  document.getElementById("oAst").textContent = o.ast;
  document.getElementById("aStl").textContent = a.stl;
  document.getElementById("oStl").textContent = o.stl;
  document.getElementById("aBlk").textContent = a.blk;
  document.getElementById("oBlk").textContent = o.blk;

  const curHalf = sheetState.activeHalf === 2 ? 2 : 1;
  ["btnHalf1", "btnHalf2"].forEach((id, i) => {
    const btn = document.getElementById(id);
    const active = curHalf === i + 1;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-pressed", String(active));
    btn.disabled = locked;
  });

  document.getElementById("v2Pad").classList.toggle("is-locked", locked);
  document.querySelectorAll(".v2-tap, .v2-stat-btn, .v2-pts-btn").forEach((b) => {
    b.disabled = locked;
  });
  document.getElementById("btnUndo").disabled = locked || sheetState.history.length === 0;

  const banner = document.getElementById("statusBanner");
  const finishBtn = document.getElementById("btnFinishGame");
  if (locked) {
    banner.classList.remove("is-hidden");
    document.getElementById("statusBannerScore").textContent =
      `ALCOTT ${a.pts} — ${(currentOppMeta?.school || "OPPONENT").toUpperCase()} ${o.pts}`;
    document.getElementById("statusBannerDetail").textContent = `Completed ${formatStamp(sheetState.completedAt)}`;
    finishBtn.textContent = "FINISHED";
    finishBtn.disabled = true;
  } else {
    banner.classList.add("is-hidden");
    finishBtn.textContent = "FINISH GAME";
    finishBtn.disabled = false;
  }

  renderFire();
  renderPlayByPlay();
}

// 🔥 5 straight made field goals = ON FIRE (stops on the next FG miss, or when the game is final)
function renderFire() {
  const live = !sheetState.completedAt;
  [
    ["alcott", "alcottScoreCard", "ALCOTT"],
    ["away", "awayScoreCard", (currentOppMeta?.school || "OPPONENT").toUpperCase()]
  ].forEach(([team, cardId, name]) => {
    const on = live && isTeamOnFire(sheetState.history, team);
    setTeamOnFire(document.getElementById(cardId), on);
    if (on && !fireState[team]) showToast(`🔥 ${name} IS ON FIRE!`);
    fireState[team] = on;
  });
}

function renderPlayByPlay() {
  const count = sheetState.history.length;
  document.getElementById("pbpCountPill").textContent = `${count} PLAY${count === 1 ? "" : "S"}`;
  const list = document.getElementById("pbpList");
  if (!count) {
    list.innerHTML = `<li class="v2-pbp-empty">No plays logged yet. Tap any stat above.</li>`;
    return;
  }
  const oppShort = (currentOppMeta?.school || "OPP").toUpperCase();
  list.innerHTML = sheetState.history.slice().reverse().map((h) => {
    const isAlcott = h.team === "alcott";
    const tStr = new Date(h.ts).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
    return `
      <li class="v2-pbp-row">
        <span class="v2-pbp-half">${h.half === 2 ? "2H" : "1H"}</span>
        <span class="v2-pbp-team ${isAlcott ? "v2-pbp-team--alcott" : "v2-pbp-team--away"}">${escapeHTML(isAlcott ? "ALCOTT" : oppShort)}</span>
        <span class="v2-pbp-act">${escapeHTML(h.label)}</span>
        <span class="v2-pbp-score">${escapeHTML(h.score || "0–0")}</span>
        <span class="v2-pbp-time">${escapeHTML(tStr)}</span>
      </li>`;
  }).join("");
}

// ---------------------------------------------------------------------------
// LIVE FIRESTORE MODE
// ---------------------------------------------------------------------------
function updateModeBadge() {
  const btn = document.getElementById("modeBadgeBtn");
  btn.textContent = isLiveMode ? "● LIVE" : "LOCAL";
  btn.classList.toggle("is-live", isLiveMode);
}

function stopLiveSub() {
  if (unsubLiveGame) { unsubLiveGame(); unsubLiveGame = null; }
}

function startLiveSub({ offerBackupPromote = false } = {}) {
  stopLiveSub();
  if (!isLiveMode || !window.AlcottLive || !currentGame) return;
  const gameId = currentGame.id;
  pendingBackupPrompt = offerBackupPromote;
  unsubLiveGame = window.AlcottLive.subscribeGame(gameId, (cloudDoc) => {
    if (!currentGame || currentGame.id !== gameId || !isLiveMode) return;
    if (pendingBackupPrompt) {
      pendingBackupPrompt = false;
      const cloudActive = hasActivity(cloudDoc);
      const localActive = hasActivity(sheetState);
      const differs =
        !cloudActive ||
        (cloudDoc.history?.length || 0) !== (sheetState.history?.length || 0) ||
        (cloudDoc.updatedAt || 0) !== (sheetState.updatedAt || 0);

      // Stats were already entered on this phone — offer to make them the official live copy
      if (localActive && differs) {
        if (confirm("Publish your local stats for this game to the live site?")) {
          lastPublishedTs = Date.now();
          sheetState.updatedAt = lastPublishedTs;
          window.AlcottLive.publishGame(gameId, sheetState).then((res) => {
            showToast(res.ok ? "Published local stats to live site!" : `Live publish failed: ${res.error || "error"}`);
          });
          return;
        }
        if (cloudActive) {
          adoptCloud(cloudDoc);
          showToast("Loaded live game stats");
        }
        return;
      }
      if (cloudActive && !localActive) {
        adoptCloud(cloudDoc);
        showToast("Synced live game stats");
      }
      return;
    }
    if (!cloudDoc) return;
    const cloudTs = Number(cloudDoc.updatedAt) || 0;
    if (cloudTs === lastPublishedTs) return;
    if (cloudTs > (sheetState?.updatedAt || 0)) adoptCloud(cloudDoc);
  }, () => {});
}

function adoptCloud(cloudDoc) {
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
  try { localStorage.setItem(`${STORAGE_PREFIX}${currentGame.id}`, JSON.stringify(sheetState)); } catch { /* ignore */ }
  renderAll();
}

async function initLive(live) {
  const params = new URLSearchParams(location.search);
  const key = params.get("scorer");
  if (key) {
    params.delete("scorer");
    const qs = params.toString();
    history.replaceState(null, "", location.pathname + (qs ? `?${qs}` : ""));
    const res = await live.authorizeScorer(key);
    isLiveMode = res.ok;
    updateModeBadge();
    if (res.ok) {
      startLiveSub({ offerBackupPromote: true });
      showToast("● LIVE TO SITE — Official Scorer active");
    } else {
      showToast("Invalid scorer key — staying in LOCAL");
    }
    return;
  }
  if (await live.tryRestoreScorerSession()) {
    isLiveMode = true;
    updateModeBadge();
    startLiveSub({ offerBackupPromote: false });
  }
}

async function copyStats() {
  if (!sheetState || !currentGame) return;
  const aS = sheetState.teams.alcott;
  const oS = sheetState.teams.away;
  const aT = deriveTotals(aS);
  const oT = deriveTotals(oS);
  const halves = sanitizeHalves(sheetState.halves, sheetState.teams);
  const oppFull = `${currentOppMeta.school} ${currentOppMeta.mascot}`.toUpperCase();
  const block = (title, s, t) => [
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

  const gameDateStr = currentGame.tbd
    ? "Date & Time TBC"
    : fmtDate(currentGame.start, {
        weekday: "short", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit"
      });
  const completedStr = sheetState.completedAt ? formatStamp(sheetState.completedAt) : "In Progress";

  const text = [
    `ALCOTT WILDCATS vs ${oppFull}`,
    `Game Date: ${gameDateStr}`,
    `Completed at: ${completedStr}`,
    `Score: Alcott ${aT.pts} - ${currentGame.opponent} ${oT.pts}`,
    `1st Half: Alcott ${halves.alcott[0]} - ${currentGame.opponent} ${halves.away[0]} | 2nd Half: Alcott ${halves.alcott[1]} - ${currentGame.opponent} ${halves.away[1]}`,
    "",
    block("ALCOTT WILDCATS", aS, aT),
    "",
    block(oppFull, oS, oT)
  ].join("\n");
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      fallbackCopy(text);
    }
    showToast("Copied stats summary!");
  } catch {
    try {
      fallbackCopy(text);
      showToast("Copied stats summary!");
    } catch {
      showToast("Could not copy — check permissions");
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

// Visual-only referee whistle drop (no sound)
function playWhistleAnimation() {
  const overlay = document.getElementById("whistleOverlay");
  if (!overlay) return;
  overlay.classList.remove("is-playing");
  void overlay.offsetWidth;
  overlay.classList.add("is-playing");
  clearTimeout(whistleTimer);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  whistleTimer = setTimeout(() => overlay.classList.remove("is-playing"), reduced ? 650 : 1200);
}

function showToast(msg) {
  const el = document.getElementById("sheetToast");
  el.textContent = msg;
  el.classList.add("is-visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("is-visible"), 2000);
}

// ---------------------------------------------------------------------------
// INIT
// ---------------------------------------------------------------------------
document.addEventListener("DOMContentLoaded", async () => {
  try {
    const schedule = await loadJSON("data/schedule.json");
    gamesList = (schedule.games || [])
      .filter((g) => !g.canceled)
      .sort((a, b) => new Date(a.start) - new Date(b.start));

    const sel = document.getElementById("gameSelect");
    sel.innerHTML = gamesList.map((g) => `<option value="${g.id}">${escapeHTML(formatGameOption(g))}</option>`).join("");

    const initial = pickInitialGame(gamesList);
    if (initial) {
      sel.value = initial.id;
      selectGame(initial.id, { updateUrl: false });
    }

    sel.addEventListener("change", (e) => selectGame(e.target.value, { updateUrl: true }));

    document.querySelectorAll("[data-score-team]").forEach((btn) => {
      btn.addEventListener("click", () => adjustScore(btn.dataset.scoreTeam, Number(btn.dataset.scoreDelta), btn));
    });

    document.getElementById("v2Pad").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-act]");
      if (!btn || btn.disabled) return;
      handleStatTap(btn.dataset.team, btn.dataset.act, btn);
    });

    document.getElementById("btnHalf1").addEventListener("click", () => {
      if (!sheetState || sheetState.completedAt) return;
      sheetState.activeHalf = 1;
      saveGameState();
      renderAll();
      showToast("1st Half active");
    });
    document.getElementById("btnHalf2").addEventListener("click", () => {
      if (!sheetState || sheetState.completedAt) return;
      sheetState.activeHalf = 2;
      saveGameState();
      renderAll();
      showToast("2nd Half active");
    });

    document.getElementById("btnUndo").addEventListener("click", undoLast);
    document.getElementById("btnFinishGame").addEventListener("click", () => {
      if (!sheetState || sheetState.completedAt) return;
      sheetState.completedAt = Date.now();
      saveGameState();
      renderAll();
      playWhistleAnimation();
      showToast("Game complete · Timestamp saved");
    });
    document.getElementById("btnReopenGame").addEventListener("click", () => {
      if (!sheetState) return;
      sheetState.completedAt = null;
      saveGameState();
      renderAll();
      showToast("Game reopened");
    });
    document.getElementById("btnCopyStats").addEventListener("click", copyStats);
    document.getElementById("btnResetGame").addEventListener("click", () => {
      if (!sheetState || !currentGame) return;
      if (!confirm(`Reset all stats for Alcott vs ${currentGame.opponent}?`)) return;
      sheetState = createEmptyState(currentGame);
      saveGameState({ publish: false });
      if (isLiveMode && window.AlcottLive?.isAuthorized()) {
        window.AlcottLive.clearLiveGame(currentGame.id);
      }
      renderAll();
      showToast("Game stats reset");
    });

    document.getElementById("modeBadgeBtn").addEventListener("click", async () => {
      if (isLiveMode) {
        if (!confirm("Switch back to private LOCAL mode?")) return;
        window.AlcottLive?.exitLiveMode();
        isLiveMode = false;
        stopLiveSub();
        updateModeBadge();
        showToast("Switched to LOCAL mode");
        return;
      }
      const key = prompt("Enter Official Scorer key for ● LIVE mode:");
      if (!key || !key.trim()) return;
      const res = await window.AlcottLive.authorizeScorer(key.trim());
      isLiveMode = res.ok;
      updateModeBadge();
      if (res.ok) {
        startLiveSub({ offerBackupPromote: true });
        showToast("● LIVE TO SITE — Official Scorer active");
      } else {
        showToast("Invalid scorer key");
      }
    });

    updateModeBadge();
    whenAlcottLiveReady((live) => initLive(live));
  } catch {
    showToast("Could not load schedule");
  }
});
