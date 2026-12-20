// ============================================================================
// ALCOTT WILDCATS — iPhone-First Game Day Stat Sheet (Dev-Only)
// Zero Youth PII: players identified strictly by p01–p11, first, 1-letter lastInitial
// ============================================================================

const STORAGE_PREFIX = "alcott_stat_sheet_v1_";
const GRACE_MS = 24 * 60 * 60 * 1000;

const TEAM_GOALS = [
  { key: "pts", label: "PTS", targetLabel: "30+", check: (t) => t.pts >= 30, fmt: (t) => String(t.pts) },
  { key: "reb", label: "REB", targetLabel: "20+", check: (t) => t.reb >= 20, fmt: (t) => String(t.reb) },
  { key: "tov", label: "TO", targetLabel: "<10", check: (t) => t.tov < 10, warn: (t) => t.tov >= 10, fmt: (t) => String(t.tov) },
  { key: "ast", label: "AST", targetLabel: "10+", check: (t) => t.ast >= 10, fmt: (t) => String(t.ast) },
  { key: "stl", label: "STL", targetLabel: "10+", check: (t) => t.stl >= 10, fmt: (t) => String(t.stl) },
  { key: "putbacks", label: "PUT", targetLabel: "8+", check: (t) => t.putbacks >= 8, fmt: (t) => String(t.putbacks) },
  { key: "fg", label: "FG%", targetLabel: "25%+", check: (t) => t.fga > 0 && pct(t.fgm, t.fga) >= 25, fmt: (t) => `${Math.round(pct(t.fgm, t.fga))}%` },
  { key: "ft", label: "FT%", targetLabel: "45%+", check: (t) => t.fta > 0 && pct(t.ftm, t.fta) >= 45, fmt: (t) => `${Math.round(pct(t.ftm, t.fta))}%` }
];

let gamesList = [];
let rosterPlayers = [];
let currentGame = null;
let selectedPlayerId = null;
let sheetState = null;
let toastTimer = null;
let graceTicker = null;

document.addEventListener("DOMContentLoaded", async () => {
  try {
    const [schedule, roster] = await Promise.all([
      loadJSON("data/schedule.json"),
      loadJSON("data/roster.json")
    ]);

    gamesList = (schedule.games || [])
      .filter((g) => !g.canceled)
      .sort((a, b) => new Date(a.start) - new Date(b.start));

    rosterPlayers = (roster.players || [])
      .slice()
      .sort((a, b) => a.number - b.number);

    selectedPlayerId = rosterPlayers[0]?.id || "team";

    const initialGame = pickInitialGame(gamesList);
    populateGameSelector(gamesList, initialGame?.id);
    if (initialGame) {
      selectGame(initialGame.id, { updateUrl: false });
    }

    wireControls();
    startGraceTicker();
  } catch (err) {
    document.getElementById("gameMetaLine").textContent = "Unable to load schedule or roster data.";
  }
});

// ---------------------------------------------------------------------------
// GAME SELECTION & PERSISTENCE (localStorage)
// ---------------------------------------------------------------------------
function pickInitialGame(games) {
  if (!games.length) return null;
  const paramId = new URLSearchParams(location.search).get("id");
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

function createEmptyState(game) {
  return {
    version: 1,
    gameId: game.id,
    opponent: game.opponent,
    oppPts: typeof game.scoreAgainst === "number" ? game.scoreAgainst : 0,
    events: [],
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
    return {
      version: 1,
      gameId: game.id,
      opponent: game.opponent,
      oppPts: Number.isFinite(parsed.oppPts) ? Math.max(0, parsed.oppPts) : 0,
      events: Array.isArray(parsed.events) ? parsed.events : [],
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
    const pill = document.getElementById("saveIndicator");
    if (pill) {
      pill.textContent = "SAVED";
      clearTimeout(pill._t);
      pill._t = setTimeout(() => {
        pill.textContent = "AUTO-SAVED";
      }, 900);
    }
    refreshSelectorLabels();
  } catch {
    showToast("Storage full — copy JSON to save stats");
  }
}

function getGameLockStatus(state) {
  if (!state || !state.completedAt) {
    return { mode: "live", remainingMs: 0 };
  }
  const elapsed = Date.now() - state.completedAt;
  if (elapsed >= GRACE_MS) {
    return { mode: "locked", remainingMs: 0 };
  }
  return { mode: "grace", remainingMs: GRACE_MS - elapsed };
}

function isLocked() {
  return getGameLockStatus(sheetState).mode === "locked";
}

function formatRemaining(ms) {
  const totalMin = Math.max(0, Math.ceil(ms / 60000));
  const hrs = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  return `${hrs}h ${String(mins).padStart(2, "0")}m`;
}

function populateGameSelector(games, selectedId) {
  const sel = document.getElementById("gameSelect");
  sel.innerHTML = games
    .map((g) => {
      const dateStr = fmtDate(g.start, { month: "short", day: "numeric" });
      const tag = g.isScrimmage ? " [SCRIM]" : "";
      const saved = getSavedBadge(g.id);
      return `<option value="${escapeHTML(g.id)}"${g.id === selectedId ? " selected" : ""}>${saved}${escapeHTML(dateStr)} · vs. ${escapeHTML(g.opponent)}${tag}</option>`;
    })
    .join("");
}

function getSavedBadge(gameId) {
  try {
    const raw = localStorage.getItem(storageKey(gameId));
    if (!raw) return "";
    const parsed = JSON.parse(raw);
    if (!parsed) return "";
    if (parsed.completedAt && Date.now() - parsed.completedAt >= GRACE_MS) return "🔒 ";
    if (parsed.completedAt) return "✓ ";
    if ((parsed.events && parsed.events.length > 0) || parsed.oppPts > 0) return "● ";
  } catch {
    // ignore
  }
  return "";
}

function refreshSelectorLabels() {
  const sel = document.getElementById("gameSelect");
  if (!sel) return;
  Array.from(sel.options).forEach((opt) => {
    const g = gamesList.find((x) => x.id === opt.value);
    if (!g) return;
    const dateStr = fmtDate(g.start, { month: "short", day: "numeric" });
    const tag = g.isScrimmage ? " [SCRIM]" : "";
    opt.textContent = `${getSavedBadge(g.id)}${dateStr} · vs. ${g.opponent}${tag}`;
  });
}

function selectGame(gameId, { updateUrl = true } = {}) {
  const game = gamesList.find((g) => g.id === gameId);
  if (!game) return;
  currentGame = game;
  sheetState = loadGameState(game);

  const dateStr = fmtDate(game.start, { weekday: "short", month: "short", day: "numeric" });
  const timeStr = fmtTime(game.start);
  document.getElementById("gameMetaLine").textContent = `${dateStr} · ${timeStr} · ${game.location}`;
  document.getElementById("oppNameLabel").textContent = game.opponent.toUpperCase();

  const backLink = document.getElementById("backToGameLink");
  if (backLink) {
    const u = new URL("game.html", location.href);
    u.searchParams.set("id", game.id);
    const curParams = new URLSearchParams(location.search);
    if (curParams.get("preview") === "1") u.searchParams.set("preview", "1");
    backLink.href = u.pathname.split("/").pop() + u.search;
  }

  if (updateUrl) {
    const u = new URL(location.href);
    u.searchParams.set("id", game.id);
    history.replaceState(null, "", u.pathname + u.search);
  }

  renderAll();
}

// ---------------------------------------------------------------------------
// EVENT AGGREGATION (Single Source of Truth from sheetState.events)
// ---------------------------------------------------------------------------
function blankLine(playerId) {
  return {
    playerId,
    pts: 0,
    oreb: 0,
    dreb: 0,
    ast: 0,
    stl: 0,
    tov: 0,
    fouls: 0,
    fgm: 0,
    fga: 0,
    tpm: 0,
    tpa: 0,
    ftm: 0,
    fta: 0,
    putbacks: 0,
    pip: 0
  };
}

function computeStats(events) {
  const byPlayer = {};
  rosterPlayers.forEach((p) => {
    byPlayer[p.id] = blankLine(p.id);
  });
  byPlayer.team = blankLine("team");

  events.forEach((ev) => {
    const line = byPlayer[ev.playerId] || byPlayer.team;
    switch (ev.type) {
      case "fg2":
        line.fga += 1;
        if (ev.made) {
          line.fgm += 1;
          line.pts += 2;
        }
        break;
      case "fg3":
        line.fga += 1;
        line.tpa += 1;
        if (ev.made) {
          line.fgm += 1;
          line.tpm += 1;
          line.pts += 3;
        }
        break;
      case "ft":
        line.fta += 1;
        if (ev.made) {
          line.ftm += 1;
          line.pts += 1;
        }
        break;
      case "oreb":
        line.oreb += 1;
        break;
      case "dreb":
        line.dreb += 1;
        break;
      case "putback":
        line.putbacks += 1;
        if (ev.combo) {
          line.oreb += 1;
          line.fgm += 1;
          line.fga += 1;
          line.pts += 2;
          line.pip += 2;
        }
        break;
      case "ast":
        line.ast += 1;
        break;
      case "stl":
        line.stl += 1;
        break;
      case "tov":
        line.tov += 1;
        break;
      case "foul":
        line.fouls += 1;
        break;
      default:
        break;
    }
  });

  const allLines = [...rosterPlayers.map((p) => byPlayer[p.id]), byPlayer.team];
  const totals = sumLines(allLines);
  return { byPlayer, totals };
}

function getPlayerById(id) {
  if (id === "team") return { id: "team", number: "TM", first: "TEAM", lastInitial: "" };
  return rosterPlayers.find((p) => p.id === id) || { id: "team", number: "TM", first: "TEAM", lastInitial: "" };
}

function shortTag(id) {
  if (id === "team") return "TM";
  const p = rosterPlayers.find((x) => x.id === id);
  return p ? `#${p.number}` : "TM";
}

function formatEventLabel(ev) {
  switch (ev.type) {
    case "fg2": return ev.made ? "2PT MAKE (+2)" : "2PT MISS";
    case "fg3": return ev.made ? "3PT MAKE (+3)" : "3PT MISS";
    case "ft": return ev.made ? "FT MAKE (+1)" : "FT MISS";
    case "oreb": return "OFF REBOUND";
    case "dreb": return "DEF REBOUND";
    case "putback": return ev.combo ? "PUTBACK (+2 FG · +1 OREB)" : "PUTBACK (+1)";
    case "ast": return "ASSIST";
    case "stl": return "STEAL";
    case "tov": return "TURNOVER";
    case "foul": return "PERSONAL FOUL";
    default: return ev.type;
  }
}

// ---------------------------------------------------------------------------
// ACTIONS
// ---------------------------------------------------------------------------
function logStat(statAction) {
  if (!sheetState || isLocked()) return;
  const combo = document.getElementById("putbackComboToggle")?.checked ?? true;
  const ev = {
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    ts: Date.now(),
    playerId: selectedPlayerId || "team"
  };

  switch (statAction) {
    case "fg2_make": ev.type = "fg2"; ev.made = true; break;
    case "fg2_miss": ev.type = "fg2"; ev.made = false; break;
    case "fg3_make": ev.type = "fg3"; ev.made = true; break;
    case "fg3_miss": ev.type = "fg3"; ev.made = false; break;
    case "ft_make": ev.type = "ft"; ev.made = true; break;
    case "ft_miss": ev.type = "ft"; ev.made = false; break;
    case "oreb": ev.type = "oreb"; break;
    case "dreb": ev.type = "dreb"; break;
    case "putback": ev.type = "putback"; ev.combo = combo; break;
    case "ast": ev.type = "ast"; break;
    case "stl": ev.type = "stl"; break;
    case "tov": ev.type = "tov"; break;
    case "foul": ev.type = "foul"; break;
    default: return;
  }

  sheetState.events.push(ev);
  saveGameState();
  renderAll();
}

function toggleShotEvent(eventId) {
  if (!sheetState || isLocked()) return;
  const ev = sheetState.events.find((e) => e.id === eventId);
  if (!ev || (ev.type !== "fg2" && ev.type !== "fg3" && ev.type !== "ft")) return;
  ev.made = !ev.made;
  saveGameState();
  renderAll();
  const kind = ev.type === "fg2" ? "2PT" : ev.type === "fg3" ? "3PT" : "FT";
  showToast(`${shortTag(ev.playerId)} ${kind} flipped to ${ev.made ? "MAKE ◉" : "MISS ✕"}`);
}

function undoLastEvent() {
  if (!sheetState || isLocked() || !sheetState.events.length) return;
  const removed = sheetState.events.pop();
  saveGameState();
  renderAll();
  showToast(`Undid ${shortTag(removed.playerId)} ${formatEventLabel(removed)}`);
}

function deleteEventById(eventId) {
  if (!sheetState || isLocked()) return;
  const idx = sheetState.events.findIndex((e) => e.id === eventId);
  if (idx === -1) return;
  const [removed] = sheetState.events.splice(idx, 1);
  saveGameState();
  renderAll();
  showToast(`Removed ${shortTag(removed.playerId)} ${formatEventLabel(removed)}`);
}

function adjustOpponentScore(delta) {
  if (!sheetState || isLocked()) return;
  sheetState.oppPts = Math.max(0, (sheetState.oppPts || 0) + delta);
  saveGameState();
  renderAll();
}

function finishGame() {
  if (!sheetState || isLocked()) return;
  if (sheetState.completedAt) return;
  sheetState.completedAt = Date.now();
  saveGameState();
  renderAll();
  showToast("Game marked complete · 24h edit window started");
}

function reopenGame() {
  if (!sheetState || isLocked()) return;
  sheetState.completedAt = null;
  saveGameState();
  renderAll();
  showToast("Game reopened for live editing");
}

function clearCurrentGame() {
  if (!sheetState || !currentGame || isLocked()) return;
  const ok = confirm(`Clear all tracked stats for vs. ${currentGame.opponent}? This cannot be undone.`);
  if (!ok) return;
  sheetState = createEmptyState(currentGame);
  saveGameState();
  renderAll();
  showToast("Game stats cleared");
}

async function copyStatsJson() {
  if (!sheetState || !currentGame) return;
  const { byPlayer } = computeStats(sheetState.events);

  // Zero-PII payload matching data/season-stats.json / sample-stats.json game schema
  const payload = {
    gameId: currentGame.id,
    opponent: currentGame.opponent,
    oppPts: sheetState.oppPts || 0,
    completedAt: sheetState.completedAt ? new Date(sheetState.completedAt).toISOString() : null,
    players: rosterPlayers.map((p) => {
      const l = byPlayer[p.id];
      return {
        playerId: p.id,
        pts: l.pts,
        oreb: l.oreb,
        dreb: l.dreb,
        ast: l.ast,
        stl: l.stl,
        tov: l.tov,
        fouls: l.fouls,
        fgm: l.fgm,
        fga: l.fga,
        tpm: l.tpm,
        tpa: l.tpa,
        ftm: l.ftm,
        fta: l.fta,
        putbacks: l.putbacks,
        pip: l.pip
      };
    })
  };

  // Include unassigned team stats only if non-zero
  const tm = byPlayer.team;
  const hasTeamUnassigned = STAT_KEYS.some((k) => tm[k] > 0);
  if (hasTeamUnassigned) {
    payload.teamUnassigned = {
      pts: tm.pts,
      oreb: tm.oreb,
      dreb: tm.dreb,
      ast: tm.ast,
      stl: tm.stl,
      tov: tm.tov,
      fouls: tm.fouls,
      fgm: tm.fgm,
      fga: tm.fga,
      tpm: tm.tpm,
      tpa: tm.tpa,
      ftm: tm.ftm,
      fta: tm.fta,
      putbacks: tm.putbacks,
      pip: tm.pip
    };
  }

  const text = JSON.stringify(payload, null, 2);
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      fallbackCopy(text);
    }
    showToast("Copied zero-PII stats JSON to clipboard!");
  } catch {
    try {
      fallbackCopy(text);
      showToast("Copied zero-PII stats JSON to clipboard!");
    } catch {
      showToast("Could not copy automatically");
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
// RENDERING
// ---------------------------------------------------------------------------
function renderAll() {
  if (!sheetState || !currentGame) return;
  const { byPlayer, totals } = computeStats(sheetState.events);
  const lock = getGameLockStatus(sheetState);
  const locked = lock.mode === "locked";

  // Scoreboard
  document.getElementById("alcottPts").textContent = totals.pts;
  document.getElementById("oppPts").textContent = sheetState.oppPts || 0;

  // Status banner & badge
  const banner = document.getElementById("statusBanner");
  const bannerTitle = document.getElementById("statusBannerTitle");
  const bannerDetail = document.getElementById("statusBannerDetail");
  const badge = document.getElementById("gameStateBadge");
  const finishBtn = document.getElementById("btnFinishGame");
  const clearBtn = document.getElementById("btnClearGame");

  if (lock.mode === "live") {
    banner.classList.add("is-hidden");
    banner.classList.remove("is-locked");
    badge.textContent = "LIVE";
    badge.className = "score-center__badge";
    finishBtn.textContent = "FINISH GAME";
    finishBtn.disabled = false;
    clearBtn.disabled = false;
  } else if (lock.mode === "grace") {
    banner.classList.remove("is-hidden", "is-locked");
    bannerTitle.textContent = "GAME COMPLETE";
    bannerDetail.textContent = `· ${formatRemaining(lock.remainingMs)} LEFT TO EDIT`;
    badge.textContent = "FINAL";
    badge.className = "score-center__badge is-complete";
    finishBtn.textContent = "GAME FINISHED (EDITABLE)";
    finishBtn.disabled = true;
    clearBtn.disabled = false;
  } else {
    banner.classList.remove("is-hidden");
    banner.classList.add("is-locked");
    bannerTitle.textContent = "LOCKED · FINAL STATS";
    bannerDetail.textContent = "· 24h edit window closed";
    badge.textContent = "LOCKED";
    badge.className = "score-center__badge is-locked";
    finishBtn.textContent = "LOCKED · FINAL STATS";
    finishBtn.disabled = true;
    clearBtn.disabled = true;
  }

  // Disable controls when locked
  document.getElementById("statPad").classList.toggle("is-locked", locked);
  document.querySelectorAll(".stat-btn, .opp-btn").forEach((btn) => {
    btn.disabled = locked;
  });

  // Team Goals Bar
  document.getElementById("goalsBar").innerHTML = TEAM_GOALS.map((g) => {
    const hit = g.check(totals);
    const warn = g.warn ? g.warn(totals) : false;
    const cls = warn ? "is-warn" : hit ? "is-hit" : "";
    return `
      <div class="goal-chip ${cls}">
        <span class="goal-chip__lbl">${g.label}</span>
        <strong class="goal-chip__val">${g.fmt(totals)}</strong>
        <span class="goal-chip__tgt">${g.targetLabel}</span>
      </div>`;
  }).join("");

  // Player Bar (Zero-PII: only publicName(p) + #number)
  const playerPillsHtml = rosterPlayers
    .map((p) => {
      const l = byPlayer[p.id];
      const reb = l.oreb + l.dreb;
      const sel = selectedPlayerId === p.id ? "is-selected" : "";
      const foulWarn = l.fouls >= 4 ? "is-foul-trouble" : "";
      return `
        <button type="button" class="player-pill ${sel} ${foulWarn}" data-player-id="${escapeHTML(p.id)}" role="radio" aria-checked="${selectedPlayerId === p.id}">
          <span class="player-pill__num">#${p.number}</span>
          <span class="player-pill__meta">
            <span class="player-pill__name">${escapeHTML(publicName(p))}</span>
            <span class="player-pill__sub">${l.pts}P · ${reb}R · ${l.fouls}F</span>
          </span>
        </button>`;
    })
    .join("");

  const tm = byPlayer.team;
  const tmReb = tm.oreb + tm.dreb;
  const tmSel = selectedPlayerId === "team" ? "is-selected" : "";
  const teamPillHtml = `
    <button type="button" class="player-pill player-pill--team ${tmSel}" data-player-id="team" role="radio" aria-checked="${selectedPlayerId === "team"}">
      <span class="player-pill__num">TM</span>
      <span class="player-pill__meta">
        <span class="player-pill__name">TEAM</span>
        <span class="player-pill__sub">${tm.pts}P · ${tmReb}R</span>
      </span>
    </button>`;

  document.getElementById("playerBar").innerHTML = playerPillsHtml + teamPillHtml;

  // Active player summary + Undo button
  const active = getPlayerById(selectedPlayerId);
  const al = byPlayer[active.id] || byPlayer.team;
  document.getElementById("activePlayerBadge").textContent = active.id === "team" ? "TM" : `#${active.number}`;
  document.getElementById("activePlayerName").textContent = active.id === "team" ? "TEAM (UNASSIGNED)" : publicName(active);
  document.getElementById("activePlayerLine").textContent =
    `${al.pts} PTS · ${al.oreb + al.dreb} REB · ${al.ast} AST · ${al.stl} STL · ${al.tov} TO · ${al.fouls} PF`;

  const undoBtn = document.getElementById("btnUndo");
  undoBtn.disabled = locked || sheetState.events.length === 0;

  // Team shooting summary
  document.getElementById("shootingSummary").textContent =
    `FG ${totals.fgm}-${totals.fga} (${Math.round(pct(totals.fgm, totals.fga))}%) · FT ${totals.ftm}-${totals.fta} (${Math.round(pct(totals.ftm, totals.fta))}%)`;

  // Recent Shot Strip (most recent first, tap ✕ ↔ ◉ to flip)
  renderShotStrip(sheetState.events, locked);

  // Box Score Table
  renderBoxScoreTable(byPlayer, totals);

  // Play-by-Play Log
  renderPlayByPlay(sheetState.events, locked);
}

function renderShotStrip(events, locked) {
  const strip = document.getElementById("shotStrip");
  const shots = events
    .filter((e) => e.type === "fg2" || e.type === "fg3" || e.type === "ft")
    .slice(-24)
    .reverse();

  if (!shots.length) {
    strip.innerHTML = `<span class="shot-strip__empty">No shots logged yet</span>`;
    return;
  }

  strip.innerHTML = shots
    .map((s) => {
      const kind = s.type === "fg2" ? "2P" : s.type === "fg3" ? "3P" : "FT";
      const mark = s.made ? "◉" : "✕";
      const cls = s.made ? "shot-chip--make" : "shot-chip--miss";
      const stateWord = s.made ? "make" : "miss";
      return `
        <button type="button" class="shot-chip ${cls}" data-toggle-shot="${escapeHTML(s.id)}" ${locked ? "disabled" : ""}
          aria-label="${shortTag(s.playerId)} ${kind} ${stateWord}. Tap to toggle.">
          <span class="shot-chip__mark" aria-hidden="true">${mark}</span>
          <span class="shot-chip__meta">${kind} ${shortTag(s.playerId)}</span>
        </button>`;
    })
    .join("");
}

function renderBoxScoreTable(byPlayer, totals) {
  document.getElementById("boxSummaryMeta").textContent =
    `${totals.pts} PTS · ${totals.reb} REB · ${totals.tov} TO`;

  const rows = rosterPlayers.map((p) => {
    const l = byPlayer[p.id];
    const reb = l.oreb + l.dreb;
    return `
      <tr>
        <td class="col-player">#${p.number} ${escapeHTML(publicName(p))}</td>
        <td>${l.pts}</td>
        <td>${reb}</td>
        <td>${l.ast}</td>
        <td>${l.stl}</td>
        <td>${l.tov}</td>
        <td>${l.putbacks}</td>
        <td>${l.fgm}-${l.fga}</td>
        <td>${l.ftm}-${l.fta}</td>
        <td>${l.fouls}</td>
      </tr>`;
  });

  const tm = byPlayer.team;
  if (STAT_KEYS.some((k) => tm[k] > 0)) {
    rows.push(`
      <tr>
        <td class="col-player">TEAM</td>
        <td>${tm.pts}</td>
        <td>${tm.oreb + tm.dreb}</td>
        <td>${tm.ast}</td>
        <td>${tm.stl}</td>
        <td>${tm.tov}</td>
        <td>${tm.putbacks}</td>
        <td>${tm.fgm}-${tm.fga}</td>
        <td>${tm.ftm}-${tm.fta}</td>
        <td>${tm.fouls}</td>
      </tr>`);
  }

  document.getElementById("boxTableBody").innerHTML = rows.join("");
  document.getElementById("boxTableFoot").innerHTML = `
    <tr>
      <td class="col-player">TEAM TOTALS</td>
      <td>${totals.pts}</td>
      <td>${totals.reb}</td>
      <td>${totals.ast}</td>
      <td>${totals.stl}</td>
      <td>${totals.tov}</td>
      <td>${totals.putbacks}</td>
      <td>${totals.fgm}-${totals.fga}</td>
      <td>${totals.ftm}-${totals.fta}</td>
      <td>${totals.fouls}</td>
    </tr>`;
}

function renderPlayByPlay(events, locked) {
  document.getElementById("pbpCountMeta").textContent =
    `${events.length} PLAY${events.length === 1 ? "" : "S"}`;

  const list = document.getElementById("pbpList");
  if (!events.length) {
    list.innerHTML = `<li class="pbp-empty">No plays logged yet. Tap any stat button above to start.</li>`;
    return;
  }

  const items = events
    .slice()
    .reverse()
    .map((ev) => {
      const timeStr = new Date(ev.ts).toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit"
      });
      return `
        <li class="pbp-item">
          <div class="pbp-item__left">
            <span class="pbp-item__time">${escapeHTML(timeStr)}</span>
            <span class="pbp-item__who">${escapeHTML(shortTag(ev.playerId))}</span>
            <span class="pbp-item__desc">${escapeHTML(formatEventLabel(ev))}</span>
          </div>
          <button type="button" class="pbp-item__del" data-del-event="${escapeHTML(ev.id)}" ${locked ? "disabled" : ""} aria-label="Delete play">×</button>
        </li>`;
    })
    .join("");

  list.innerHTML = items;
}

// ---------------------------------------------------------------------------
// EVENT WIRING & TIMER
// ---------------------------------------------------------------------------
function wireControls() {
  document.getElementById("gameSelect").addEventListener("change", (e) => {
    selectGame(e.target.value, { updateUrl: true });
  });

  document.getElementById("playerBar").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-player-id]");
    if (!btn) return;
    selectedPlayerId = btn.dataset.playerId;
    renderAll();
  });

  document.querySelectorAll("[data-stat]").forEach((btn) => {
    btn.addEventListener("click", () => logStat(btn.dataset.stat));
  });

  document.querySelectorAll("[data-opp-delta]").forEach((btn) => {
    btn.addEventListener("click", () => adjustOpponentScore(Number(btn.dataset.oppDelta)));
  });

  document.getElementById("shotStrip").addEventListener("click", (e) => {
    const chip = e.target.closest("[data-toggle-shot]");
    if (!chip) return;
    toggleShotEvent(chip.dataset.toggleShot);
  });

  document.getElementById("pbpList").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-del-event]");
    if (!btn) return;
    deleteEventById(btn.dataset.delEvent);
  });

  document.getElementById("putbackComboToggle").addEventListener("change", (e) => {
    document.getElementById("putbackBtnSub").textContent = e.target.checked
      ? "+2 · +1 OREB"
      : "+1 PUT ONLY";
  });

  document.getElementById("btnUndo").addEventListener("click", undoLastEvent);
  document.getElementById("btnFinishGame").addEventListener("click", finishGame);
  document.getElementById("btnReopenGame").addEventListener("click", reopenGame);
  document.getElementById("btnCopyJson").addEventListener("click", copyStatsJson);
  document.getElementById("btnClearGame").addEventListener("click", clearCurrentGame);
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
  }, 2200);
}
