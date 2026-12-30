// ============================================================================
// GAME DAY ARENA — Split-screen Alcott vs Opponent + ESPN Game Stats Table & PBP
// ============================================================================

const RSVP_ORDER = { in: 0, maybe: 1, none: 2, out: 3 };
const RSVP_LABEL = { in: "IN", maybe: "MAYBE", out: "OUT", none: "NO REPLY" };

function whenAlcottLiveReady(cb) {
  if (window.AlcottLive) {
    cb(window.AlcottLive);
  } else {
    window.addEventListener("alcott-live-ready", () => cb(window.AlcottLive), { once: true });
  }
}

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

  // Prevent TeamSnap link inside collapsed RSVP summary from toggling the accordion
  const tsLink = document.getElementById("rsvpTeamSnapLink");
  if (tsLink) {
    tsLink.addEventListener("click", (e) => e.stopPropagation());
  }

  const pbpList = document.getElementById("gamePbpList");
  if (pbpList) {
    pbpList.style.setProperty("--pbp-away-primary", opp.primary);
    pbpList.style.setProperty("--pbp-away-accent", opp.accent);
  }

  renderMatchup(game, idx, games.length, null, standings.teams || {});
  renderRsvp(roster.players, rsvpMap);
  renderPager(games, idx);

  // Subscribe to official Firestore live broadcast (LOCAL MODE stays strictly private)
  subscribeToLiveGame(game.id, (liveState) => {
    renderLiveScoreAndStatus(game, liveState);
    renderLineScore(game, liveState);
    renderGameStatsTable(liveState, opp);
    renderGamePlayByPlay(liveState, opp);
  });
});

// ---------------------------------------------------------------------------
// LIVE STATE PROVIDER (Firestore liveGames/{gameId} only — isolated from LOCAL)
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
    blk: 0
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
    blk: Math.max(0, s.blk)
  };
}

function normalizeCloudState(gameId, raw) {
  if (!raw || typeof raw !== "object") return null;
  return {
    version: 3,
    gameId,
    opponent: raw.opponent || "",
    teams: {
      alcott: sanitizeTeamStats(raw.teams?.alcott),
      away: sanitizeTeamStats(raw.teams?.away)
    },
    history: Array.isArray(raw.history) ? raw.history : [],
    activeHalf: raw.activeHalf === 2 ? 2 : 1,
    halves: raw.halves && typeof raw.halves === "object" ? raw.halves : null,
    completedAt: Number.isFinite(raw.completedAt) ? raw.completedAt : null,
    updatedAt: Number.isFinite(raw.updatedAt) ? raw.updatedAt : null
  };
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
  // Render clean 0-0 immediately until official Firestore doc arrives
  onUpdate(null);
  let unsub = null;
  whenAlcottLiveReady((live) => {
    unsub = live.subscribeGame(
      gameId,
      (cloudDoc) => {
        onUpdate(normalizeCloudState(gameId, cloudDoc));
      },
      () => {
        // Keep clean 0-0 if offline
      }
    );
  });
  return () => {
    if (unsub) unsub();
  };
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

  const liveHalves = active && liveState?.halves ? liveState.halves : null;
  const aH1 = liveHalves?.alcott?.[0] ?? game.halves?.alcott?.[0] ?? "—";
  const aH2 = liveHalves?.alcott?.[1] ?? game.halves?.alcott?.[1] ?? "—";
  const oH1 = liveHalves?.away?.[0] ?? game.halves?.opp?.[0] ?? "—";
  const oH2 = liveHalves?.away?.[1] ?? game.halves?.opp?.[1] ?? "—";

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
// ESPN-STYLE 2-ROW SCROLLABLE GAME STATS TABLE (NO GOALS) + PLAY-BY-PLAY
// ---------------------------------------------------------------------------
function renderGameStatsTable(liveState, oppMeta) {
  const tbody = document.getElementById("gameStatsBody");
  if (!tbody) return;

  const a = deriveTeamTotals(liveState?.teams?.alcott);
  const o = deriveTeamTotals(liveState?.teams?.away);
  const active = hasLiveActivity(liveState);

  const lead = (valA, valO, lowerWins = false) => {
    if (!active || valA === valO) return ["", ""];
    if (lowerWins) return valA < valO ? ["is-lead", ""] : ["", "is-lead"];
    return valA > valO ? ["is-lead", ""] : ["", "is-lead"];
  };

  const [aFgC, oFgC] = lead(a.fgPct, o.fgPct);
  const [aFtC, oFtC] = lead(a.ftPct, o.ftPct);
  const [aOrebC, oOrebC] = lead(a.oreb, o.oreb);
  const [aDrebC, oDrebC] = lead(a.dreb, o.dreb);
  const [aRebC, oRebC] = lead(a.reb, o.reb);
  const [aTovC, oTovC] = lead(a.tov, o.tov, true);
  const [aAstC, oAstC] = lead(a.ast, o.ast);
  const [aStlC, oStlC] = lead(a.stl, o.stl);
  const [aBlkC, oBlkC] = lead(a.blk, o.blk);

  tbody.innerHTML = `
    <tr class="gs-row--alcott">
      <td class="gs-team">
        <span class="gs-team-cell">
          <img src="assets/wildcat-mascot.png" alt="Alcott Wildcats" class="gs-crest gs-crest--alcott" width="22" height="22">
          <span class="gs-team-name">ALCOTT</span>
        </span>
      </td>
      <td>${a.fgm}-${a.fga}</td>
      <td class="${aFgC}">${a.fgPct}%</td>
      <td>${a.ftm}-${a.fta}</td>
      <td class="${aFtC}">${a.ftPct}%</td>
      <td class="${aOrebC}">${a.oreb}</td>
      <td class="${aDrebC}">${a.dreb}</td>
      <td class="${aRebC}">${a.reb}</td>
      <td class="${aTovC}">${a.tov}</td>
      <td class="${aAstC}">${a.ast}</td>
      <td class="${aStlC}">${a.stl}</td>
      <td class="${aBlkC}">${a.blk}</td>
    </tr>
    <tr class="gs-row--away">
      <td class="gs-team">
        <span class="gs-team-cell">
          <img src="${escapeHTML(oppMeta.img)}" alt="${escapeHTML(oppMeta.school)} ${escapeHTML(oppMeta.mascot)}" class="gs-crest" width="22" height="22">
          <span class="gs-team-name">${escapeHTML(oppMeta.school.toUpperCase())}</span>
        </span>
      </td>
      <td>${o.fgm}-${o.fga}</td>
      <td class="${oFgC}">${o.fgPct}%</td>
      <td>${o.ftm}-${o.fta}</td>
      <td class="${oFtC}">${o.ftPct}%</td>
      <td class="${oOrebC}">${o.oreb}</td>
      <td class="${oDrebC}">${o.dreb}</td>
      <td class="${oRebC}">${o.reb}</td>
      <td class="${oTovC}">${o.tov}</td>
      <td class="${oAstC}">${o.ast}</td>
      <td class="${oStlC}">${o.stl}</td>
      <td class="${oBlkC}">${o.blk}</td>
    </tr>`;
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
