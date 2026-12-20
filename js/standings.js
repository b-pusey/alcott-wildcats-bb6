// ============================================================================
// DIVISION STANDINGS — TEAMSNAP SYNCED RANKINGS + SIDECAR GAME HISTORY CANVAS
// ============================================================================

const TEAM_ACCENTS = {
  Alcott: "#38bdf8",
  Burley: "#f97316",
  Coonley: "#f59e0b",
  "Daystar Academy": "#eab308",
  Hamilton: "#ef4444",
  Hawthorne: "#06b6d4",
  NPES: "#14b8a6",
  RPMS: "#a855f7",
  "Sacred Heart": "#f43f5e",
  Waters: "#10b981"
};

const stState = {
  ranked: [],
  scheduleGames: [],
  selectedSchool: null
};

function winPct(t) {
  const gp = t.wins + t.losses + t.ties;
  if (!gp) return ".000";
  const val = (t.wins + t.ties * 0.5) / gp;
  return val === 1 ? "1.000" : val.toFixed(3).replace(/^0/, "");
}

function teamAccent(school) {
  return TEAM_ACCENTS[school] || getOpponentMeta(school).accent || "#38bdf8";
}

function teamMascotSrc(school) {
  if (school === "Alcott") return "assets/wildcat-mascot.png";
  return getOpponentMeta(school).img;
}

function teamMascotHTML(school) {
  if (school === "Alcott") {
    return `<img src="assets/wildcat-mascot.png" alt="Alcott Wildcats mascot" width="44" height="44">`;
  }
  const opp = getOpponentMeta(school);
  return renderMascotSVG(opp);
}

function teamMascotLabel(school) {
  if (school === "Alcott") return "Wildcats";
  return getOpponentMeta(school).mascot;
}

document.addEventListener("DOMContentLoaded", async () => {
  const [standings, schedule] = await Promise.all([
    loadJSON("data/standings.json").catch(() => ({ division: "NBL · B6B", teams: {} })),
    loadJSON("data/schedule.json").catch(() => ({ games: [] }))
  ]);

  if (standings.division) {
    document.getElementById("divisionLabel").textContent = standings.division;
  }
  if (standings.updatedAt) {
    const upd = fmtDate(standings.updatedAt, { month: "short", day: "numeric" });
    document.getElementById("standingsUpdated").textContent = `TeamSnap · ${upd}`;
  }

  stState.scheduleGames = (schedule.games || []).filter((g) => !g.canceled && !g.isScrimmage);

  const rawTeams = Object.entries(standings.teams || {}).map(([school, t]) => ({
    school,
    wins: Number(t.wins || 0),
    losses: Number(t.losses || 0),
    ties: Number(t.ties || 0),
    pf: Number(t.pf || 0),
    pa: Number(t.pa || 0),
    history: Array.isArray(t.history) ? t.history : []
  }));

  rawTeams.sort((a, b) => {
    const aGp = a.wins + a.losses + a.ties;
    const bGp = b.wins + b.losses + b.ties;
    const aPct = aGp ? (a.wins + a.ties * 0.5) / aGp : -1;
    const bPct = bGp ? (b.wins + b.ties * 0.5) / bGp : -1;
    if (bPct !== aPct) return bPct - aPct;
    if (b.wins !== a.wins) return b.wins - a.wins;
    if (a.losses !== b.losses) return a.losses - b.losses;
    const diff = (b.pf - b.pa) - (a.pf - a.pa);
    if (diff !== 0) return diff;
    if (a.school === "Alcott") return -1;
    if (b.school === "Alcott") return 1;
    return a.school.localeCompare(b.school);
  });

  stState.ranked = rawTeams.map((t, idx) => ({ ...t, rank: idx + 1 }));

  const alcott = stState.ranked.find((t) => t.school === "Alcott");
  if (alcott) {
    const rec = alcott.ties ? `${alcott.wins}–${alcott.losses}–${alcott.ties}` : `${alcott.wins}–${alcott.losses}`;
    const el = document.getElementById("alcottRankRec");
    if (el) el.textContent = `#${alcott.rank} · ${rec}`;
  }

  renderStandingsGrid();
  wireDrawer();
});

function renderStandingsGrid() {
  const grid = document.getElementById("standingsGrid");
  grid.innerHTML = "";

  stState.ranked.forEach((t) => {
    const isAlcott = t.school === "Alcott";
    const accent = teamAccent(t.school);
    const wmSrc = teamMascotSrc(t.school);
    const rankCls = t.rank <= 3 ? ` st-rank--${t.rank}` : "";

    const card = document.createElement("button");
    card.type = "button";
    card.className = `st-card${isAlcott ? " is-alcott" : ""}${stState.selectedSchool === t.school ? " is-selected" : ""}`;
    card.style.setProperty("--team-accent", accent);
    card.setAttribute("aria-label", `Rank ${t.rank} ${t.school} ${teamMascotLabel(t.school)}, ${t.wins} wins ${t.losses} losses — view game history`);

    card.innerHTML = `
      <img src="${wmSrc}" alt="" class="st-card__wm${isAlcott ? " st-card__wm--alcott" : ""}" aria-hidden="true">
      <div class="st-card__left">
        <span class="st-rank${rankCls}">${t.rank}</span>
        <span class="st-mascot${isAlcott ? " st-mascot--alcott" : ""}" aria-hidden="true">${teamMascotHTML(t.school)}</span>
        <div class="st-identity">
          <div class="st-school-row">
            <span class="st-school">${escapeHTML(t.school.toUpperCase())}</span>
            ${isAlcott ? `<span class="st-you-pill">US</span>` : ""}
          </div>
          <span class="st-mascot-label">${escapeHTML(teamMascotLabel(t.school))}</span>
        </div>
      </div>
      <div class="st-card__right">
        <div class="st-stat">
          <span class="st-stat__label">W</span>
          <strong class="st-stat__val">${t.wins}</strong>
        </div>
        <div class="st-stat">
          <span class="st-stat__label">L</span>
          <strong class="st-stat__val">${t.losses}</strong>
        </div>
        <div class="st-stat">
          <span class="st-stat__label">T</span>
          <strong class="st-stat__val">${t.ties}</strong>
        </div>
        <span class="st-divider" aria-hidden="true"></span>
        <div class="st-stat st-stat--pct">
          <span class="st-stat__label">WIN %</span>
          <strong class="st-stat__val">${winPct(t)}</strong>
        </div>
        <span class="st-card__chev" aria-hidden="true">›</span>
      </div>`;

    card.addEventListener("click", () => openTeamDrawer(t));
    grid.appendChild(card);
  });
}

function buildTeamHistory(team) {
  const items = [];
  team.history.forEach((h) => items.push(h));

  if (team.school === "Alcott") {
    stState.scheduleGames.forEach((g) => {
      const hasScore = g.scoreFor !== null && g.scoreAgainst !== null;
      const result = !hasScore
        ? "UP"
        : g.scoreFor > g.scoreAgainst
          ? "W"
          : g.scoreFor < g.scoreAgainst
            ? "L"
            : "T";
      items.push({
        date: g.start,
        opponent: g.opponent,
        location: g.location,
        result,
        score: hasScore ? `${g.scoreFor}–${g.scoreAgainst}` : fmtTime(g.start)
      });
    });
  } else if (!items.length) {
    stState.scheduleGames
      .filter((g) => g.opponent === team.school)
      .forEach((g) => {
        const hasScore = g.scoreFor !== null && g.scoreAgainst !== null;
        const result = !hasScore
          ? "UP"
          : g.scoreAgainst > g.scoreFor
            ? "W"
            : g.scoreAgainst < g.scoreFor
              ? "L"
              : "T";
        items.push({
          date: g.start,
          opponent: "Alcott",
          location: g.location,
          result,
          score: hasScore ? `${g.scoreAgainst}–${g.scoreFor}` : fmtTime(g.start)
        });
      });
  }

  return items.sort((a, b) => new Date(a.date) - new Date(b.date));
}

function openTeamDrawer(team) {
  stState.selectedSchool = team.school;
  renderStandingsGrid();

  const isAlcott = team.school === "Alcott";
  const drawer = document.getElementById("teamDrawer");
  drawer.style.setProperty("--team-accent", teamAccent(team.school));

  const wm = document.getElementById("drawerWatermark");
  wm.src = teamMascotSrc(team.school);
  wm.className = `team-drawer__wm${isAlcott ? " team-drawer__wm--alcott" : ""}`;

  const mascotEl = document.getElementById("drawerMascot");
  mascotEl.className = `team-drawer__mascot${isAlcott ? " is-alcott" : ""}`;
  mascotEl.innerHTML = teamMascotHTML(team.school);

  document.getElementById("drawerRank").textContent = `RANK #${team.rank} · NBL B6B`;
  document.getElementById("drawerTeamName").textContent = `${team.school.toUpperCase()} ${teamMascotLabel(team.school).toUpperCase()}`;
  document.getElementById("drawerStats").innerHTML = `
    <div class="td-stat"><span>WINS</span><strong>${team.wins}</strong></div>
    <div class="td-stat"><span>LOSSES</span><strong>${team.losses}</strong></div>
    <div class="td-stat"><span>TIES</span><strong>${team.ties}</strong></div>`;

  const history = buildTeamHistory(team);
  const listEl = document.getElementById("drawerGamesList");

  if (!history.length) {
    listEl.innerHTML = `<div class="td-empty">No completed games posted in TeamSnap yet. Scores &amp; results will appear here automatically once the NBL B6B season tips off Jan 6.</div>`;
  } else {
    listEl.innerHTML = history
      .map((g) => {
        const resCls = g.result === "W" ? "w" : g.result === "L" ? "l" : g.result === "T" ? "t" : "up";
        const resTxt = g.result === "UP" ? "NEXT" : g.result;
        const dateStr = fmtDate(g.date, { weekday: "short", month: "short", day: "numeric" });
        return `
          <div class="td-game">
            <span class="td-game__res td-game__res--${resCls}">${resTxt}</span>
            <div class="td-game__info">
              <strong>vs. ${escapeHTML(g.opponent)}</strong>
              <span>${escapeHTML(dateStr)}${g.location ? ` · ${escapeHTML(g.location)}` : ""}</span>
            </div>
            <span class="td-game__score">${escapeHTML(g.score)}</span>
          </div>`;
      })
      .join("");
  }

  const scrim = document.getElementById("drawerScrim");
  scrim.classList.remove("is-hidden");
  drawer.classList.add("is-open");
  drawer.setAttribute("aria-hidden", "false");
}

function closeTeamDrawer() {
  stState.selectedSchool = null;
  renderStandingsGrid();
  const drawer = document.getElementById("teamDrawer");
  const scrim = document.getElementById("drawerScrim");
  drawer.classList.remove("is-open");
  drawer.setAttribute("aria-hidden", "true");
  scrim.classList.add("is-hidden");
}

function wireDrawer() {
  document.getElementById("btnCloseDrawer").addEventListener("click", closeTeamDrawer);
  document.getElementById("drawerScrim").addEventListener("click", closeTeamDrawer);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && stState.selectedSchool) closeTeamDrawer();
  });
}
