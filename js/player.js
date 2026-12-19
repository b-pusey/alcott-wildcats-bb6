// ============================================================================
// PLAYER PAGE (coach only — individual stats + real 3D rotating player)
// ============================================================================
import { Player3DStage } from "./player3d.js";
import { getPlayerFit } from "./player-gear.js";

const CATEGORIES = [
  { key: "pts", label: "Points", unit: "POINTS", get: (l) => l.pts },
  { key: "reb", label: "Rebounds", unit: "REBOUNDS", get: (l) => l.oreb + l.dreb },
  { key: "ast", label: "Assists", unit: "ASSISTS", get: (l) => l.ast },
  { key: "stl", label: "Steals", unit: "STEALS", get: (l) => l.stl },
  { key: "tov", label: "Turnovers", unit: "TURNOVERS", get: (l) => l.tov, lowerIsBetter: true },
  { key: "ftm", label: "Free Throws", unit: "FT MADE", get: (l) => l.ftm },
  { key: "tpm", label: "3-PT Shots", unit: "3PT MADE", get: (l) => l.tpm }
];

const pState = { roster: [], stats: null, schedule: null, index: 0, cat: "pts", stage: null };

document.addEventListener("DOMContentLoaded", async () => {
  const [roster, stats, schedule] = await Promise.all([
    loadJSON("data/roster.json"),
    loadJSON("data/sample-stats.json"),
    loadJSON("data/schedule.json")
  ]);
  pState.roster = roster.players;
  pState.stats = stats;
  pState.schedule = schedule;

  const id = new URLSearchParams(location.search).get("id");
  pState.index = Math.max(0, pState.roster.findIndex((p) => p.id === id));

  const select = document.getElementById("playerSelect");
  select.innerHTML = pState.roster.map((p, i) => `<option value="${i}">#${p.number} ${escapeHTML(fullName(p))}</option>`).join("");
  select.addEventListener("change", () => goTo(Number(select.value)));
  document.getElementById("btnPrevPlayer").addEventListener("click", () => goTo(pState.index - 1));
  document.getElementById("btnNextPlayer").addEventListener("click", () => goTo(pState.index + 1));

  // Boot shared 3D WebGL turntable
  const container = document.getElementById("coach3dContainer");
  try {
    pState.stage = new Player3DStage(container, {
      siteRoot: "../",
      onSpinToggle: (spinning) => {
        const btn = document.getElementById("btnMotion");
        if (btn) btn.textContent = spinning ? "Pause" : "Spin";
      }
    });
  } catch (err) {
    console.error("Coach 3D stage failed:", err);
  }

  renderCatPills();
  wireStageControls();
  render(false);
});

function goTo(i) {
  const n = pState.roster.length;
  pState.index = (i + n) % n;
  const p = pState.roster[pState.index];
  history.replaceState(null, "", `?id=${p.id}`);
  render(true);
}

function playerLines(playerId) {
  return pState.stats.games.map((g) => {
    const line = g.players.find((l) => l.playerId === playerId);
    const sched = pState.schedule.games.find((s) => s.id === g.gameId);
    return { ...line, opponent: g.opponent, date: sched ? sched.start : null };
  });
}

// Simple composite rating for the showcase badge (sample-data scale).
function playerOvr(avg) {
  const score = 55 + avg.reb * 2.2 + avg.ast * 2.5 + avg.stl * 2.5 + avg.pts * 0.9 - avg.tov * 1.8;
  return Math.round(Math.min(97, Math.max(58, score)));
}

function render(animateAvatar) {
  const p = pState.roster[pState.index];
  const lines = playerLines(p.id);
  const totals = sumLines(lines);
  const gp = lines.length;
  const avg = {
    pts: totals.pts / gp, reb: totals.reb / gp, ast: totals.ast / gp, stl: totals.stl / gp, tov: totals.tov / gp
  };

  document.title = `${fullName(p)} — Coach Hub · Alcott Wildcats`;
  document.getElementById("playerSelect").value = String(pState.index);
  document.getElementById("playerNum").textContent = `#${p.number}`;
  document.getElementById("playerName").textContent = fullName(p);
  document.getElementById("playerRole").textContent = `${p.role} · Alcott Wildcats · ${gp} games`;
  document.getElementById("bigNumber").textContent = String(p.number).padStart(2, "0");
  document.getElementById("plateName").textContent = fullName(p);
  document.getElementById("playerOvr").textContent = playerOvr(avg);
  const styleLink = document.getElementById("btnStyleGear");
  if (styleLink) styleLink.href = `../roster.html?player=${p.id}`;

  document.getElementById("avgTiles").innerHTML = [
    ["PTS", avg.pts], ["REB", avg.reb], ["AST", avg.ast], ["STL", avg.stl], ["TO", avg.tov]
  ].map(([k, v]) => `<div class="avg-tile"><strong>${v.toFixed(1)}</strong><span>${k} / G</span></div>`).join("");

  renderSpotlight(lines, totals);
  renderTable(lines);

  const fit = getPlayerFit(p.id, pState.index);
  pState.stage?.setPlayer({ number: p.number, backName: publicName(p) }, fit, { swoosh: animateAvatar });
}

function renderCatPills() {
  const wrap = document.getElementById("catPills");
  wrap.innerHTML = CATEGORIES.map((c) =>
    `<button type="button" role="tab" class="cat-pill" data-cat="${c.key}" aria-selected="${c.key === pState.cat}">${c.label}</button>`
  ).join("");
  wrap.querySelectorAll("[data-cat]").forEach((btn) => {
    btn.addEventListener("click", () => {
      pState.cat = btn.dataset.cat;
      wrap.querySelectorAll("[data-cat]").forEach((b) => b.setAttribute("aria-selected", String(b === btn)));
      const p = pState.roster[pState.index];
      const lines = playerLines(p.id);
      renderSpotlight(lines, sumLines(lines));
    });
  });
}

function renderSpotlight(lines, totals) {
  const cat = CATEGORIES.find((c) => c.key === pState.cat);
  const values = lines.map(cat.get);
  const avg = values.reduce((s, v) => s + v, 0) / values.length;
  const bestIdx = cat.lowerIsBetter
    ? values.indexOf(Math.min(...values))
    : values.indexOf(Math.max(...values));
  const last = lines.length - 1;

  document.getElementById("spotAvg").textContent = avg.toFixed(1);
  document.getElementById("spotUnit").textContent = cat.key === "ftm"
    ? `FT MADE · ${pct(totals.ftm, totals.fta).toFixed(0)}% FT`
    : cat.key === "tpm" ? `3PT MADE · ${pct(totals.tpm, totals.tpa).toFixed(0)}% 3PT` : cat.unit;
  document.getElementById("spotBest").textContent = values[bestIdx];
  document.getElementById("spotBestVs").textContent = `VS ${lines[bestIdx].opponent.toUpperCase()}`;
  document.getElementById("spotLast").textContent = values[last];
  document.getElementById("spotLastVs").textContent = `VS ${lines[last].opponent.toUpperCase()}`;
  document.getElementById("chartTitle").textContent = `${cat.label} · Last ${lines.length}`;

  const max = Math.max(4, ...values) * 1.2;
  const chart = document.getElementById("playerChart");
  chart.innerHTML = `<div class="p-chart__avg" style="inset-block-end: calc((100% - 1.4rem) * ${avg / max})"><span>AVG ${avg.toFixed(1)}</span></div>`;
  values.forEach((v, i) => {
    const good = cat.lowerIsBetter ? v <= avg : v >= avg;
    chart.insertAdjacentHTML("beforeend", `
      <div class="p-bar ${good ? "" : "p-bar--below"}" style="--h:${(v / max) * 100}%; --i:${i}">
        <span class="p-bar__val">${v}</span>
        <div class="p-bar__fill"></div>
      </div>`);
  });
  chart.setAttribute("aria-label", `${cat.label} by game: ` + values.map((v, i) => `vs ${lines[i].opponent} ${v}`).join(", "));
  document.getElementById("playerChartLabels").innerHTML = lines.map((l) => `<span>vs ${escapeHTML(l.opponent.split(" ")[0])}</span>`).join("");
}

function renderTable(lines) {
  document.getElementById("gameTableBody").innerHTML = [...lines].reverse().map((l) => `
    <tr>
      <td>${l.date ? fmtDate(l.date, { month: "short", day: "numeric" }).toUpperCase() : "—"}</td>
      <td>${escapeHTML(l.opponent)}</td>
      <td>${l.pts}</td>
      <td>${l.oreb + l.dreb}</td>
      <td>${l.oreb}/${l.dreb}</td>
      <td>${l.ast}</td>
      <td>${l.stl}</td>
      <td>${l.tov}</td>
      <td>${l.fgm}-${l.fga}</td>
      <td>${l.tpm}-${l.tpa}</td>
      <td>${l.ftm}-${l.fta}</td>
      <td>${l.putbacks}</td>
      <td>${l.fouls}</td>
    </tr>`).join("");
}

function wireStageControls() {
  const btn = document.getElementById("btnMotion");
  btn.textContent = pState.stage?.autoSpin ? "Pause" : "Spin";
  btn.addEventListener("click", () => pState.stage?.toggleAutoSpin());

  document.querySelectorAll("[data-cam]").forEach((b) => {
    b.addEventListener("click", () => {
      const cam = b.dataset.cam;
      document.querySelectorAll("[data-cam]").forEach((x) => x.classList.toggle("is-active", x === b));
      if (cam === "back" || cam === "kicks") pState.stage?.setAutoSpin(false);
      pState.stage?.setCameraPreset(cam);
    });
  });
}
