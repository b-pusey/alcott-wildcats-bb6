// ============================================================================
// DIVISION STANDINGS — TEAMSNAP SYNCED RANKINGS + SIDECAR GAME HISTORY CANVAS
// ============================================================================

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

function teamMascotHTML(school) {
  if (school === "Alcott") {
    return `<img src="assets/wildcat-mascot.png" alt="" width="30" height="30">`;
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
  renderStandingsTable();
  wireDrawer();
});

function renderStandingsTable() {
  const tbody = document.getElementById("standingsBody");
  tbody.innerHTML = "";

  stState.ranked.forEach((t) => {
    const tr = document.createElement("tr");
    tr.className = `st-row ${t.school === "Alcott" ? "is-alcott" : ""} ${stState.selectedSchool === t.school ? "is-selected" : ""}`;
    tr.tabIndex = 0;
    tr.setAttribute("role", "button");
    tr.setAttribute("aria-label", `View ${t.school} game history`);

    tr.innerHTML = `
      <td class="col-rk"><span class="st-rk">${t.rank}</span></td>
      <td class="col-team">
        <div class="st-team-cell">
          <span class="st-mascot" aria-hidden="true">${teamMascotHTML(t.school)}</span>
          <div>
            <span class="st-school">${escapeHTML(t.school)}</span>
            <span class="st-mascot-label">${escapeHTML(teamMascotLabel(t.school))}</span>
            ${t.school === "Alcott" ? `<span class="st-you-pill">US</span>` : ""}
          </div>
        </div>
      </td>
      <td class="col-num"><span class="st-num">${t.wins}</span></td>
      <td class="col-num"><span class="st-num">${t.losses}</span></td>
      <td class="col-num"><span class="st-num">${t.ties}</span></td>
      <td class="col-pct"><span class="st-pct">${winPct(t)}</span></td>
      <td class="col-chev"><span class="st-chev" aria-hidden="true">›</span></td>`;

    const open = () => openTeamDrawer(t);
    tr.addEventListener("click", open);
    tr.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        open();
      }
    });
    tbody.appendChild(tr);
  });
}

function buildTeamHistory(team) {
  // Combine any synced division game history with scheduled/completed Alcott matchups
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
  renderStandingsTable();

  document.getElementById("drawerMascot").innerHTML = teamMascotHTML(team.school);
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

  const drawer = document.getElementById("teamDrawer");
  const scrim = document.getElementById("drawerScrim");
  scrim.classList.remove("is-hidden");
  drawer.classList.add("is-open");
  drawer.setAttribute("aria-hidden", "false");
}

function closeTeamDrawer() {
  stState.selectedSchool = null;
  renderStandingsTable();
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
