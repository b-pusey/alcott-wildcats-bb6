// ============================================================================
// COACH HUB — player tracker, practice plan, drills, film
// ============================================================================

const PLAN_KEY = "wildcats_coach_plan_v1";
const DEFAULT_PLAN = ["boxout-circle", "give-go-fill", "mikan", "rebound-outlet", "no-dribble", "zone-shell"];

const TRACKER_COLS = [
  { key: "number", label: "#", fmt: (v) => v },
  { key: "name", label: "PLAYER" },
  { key: "gp", label: "GP" },
  { key: "pts", label: "PTS" },
  { key: "reb", label: "REB" },
  { key: "oreb", label: "OREB" },
  { key: "dreb", label: "DREB" },
  { key: "ast", label: "AST" },
  { key: "stl", label: "STL" },
  { key: "tov", label: "TO", lowerIsBetter: true },
  { key: "fgp", label: "FG%" },
  { key: "tpm", label: "3PM" },
  { key: "ftp", label: "FT%" },
  { key: "putbacks", label: "PB" },
  { key: "fouls", label: "PF", lowerIsBetter: true }
];

const cState = { rows: [], sortKey: "reb", sortDir: -1, content: null, plan: [], drillCat: "All", filmCat: "All" };

document.addEventListener("DOMContentLoaded", async () => {
  const [roster, stats, content] = await Promise.all([
    loadJSON("data/roster.json"),
    loadJSON("data/sample-stats.json"),
    loadJSON("data/coach-content.json")
  ]);
  cState.content = content;
  buildTrackerRows(roster.players, stats);
  renderTracker();

  try {
    cState.plan = JSON.parse(localStorage.getItem(PLAN_KEY)) || DEFAULT_PLAN;
  } catch {
    cState.plan = DEFAULT_PLAN;
  }
  renderFilters("drillFilters", ["All", ...new Set(content.drills.map((d) => d.cat))], "drillCat", renderDrills);
  renderFilters("filmFilters", ["All", "Shorts", ...new Set(content.videos.map((v) => v.system))], "filmCat", renderFilm);
  renderPlan();
  renderDrills();
  renderFilm();

  const dialog = document.getElementById("videoDialog");
  wireVideoDialog(dialog);
  document.getElementById("btnClearPlan").addEventListener("click", () => {
    cState.plan = [];
    savePlan();
  });
});

// ---------------------------------------------------------------------------
// TRACKER
// ---------------------------------------------------------------------------
function buildTrackerRows(players, stats) {
  cState.rows = players.map((p) => {
    const lines = stats.games.map((g) => g.players.find((l) => l.playerId === p.id)).filter(Boolean);
    const t = sumLines(lines);
    const gp = lines.length || 1;
    return {
      id: p.id,
      number: p.number,
      name: fullName(p),
      gp: lines.length,
      pts: t.pts / gp,
      reb: t.reb / gp,
      oreb: t.oreb / gp,
      dreb: t.dreb / gp,
      ast: t.ast / gp,
      stl: t.stl / gp,
      tov: t.tov / gp,
      fgp: pct(t.fgm, t.fga),
      tpm: t.tpm / gp,
      ftp: pct(t.ftm, t.fta),
      putbacks: t.putbacks / gp,
      fouls: t.fouls / gp
    };
  });
}

function renderTracker() {
  const head = document.getElementById("trackerHead");
  head.innerHTML = `<tr>${TRACKER_COLS.map((c) => `
    <th scope="col"><button type="button" class="sort-btn" data-sort="${c.key}" aria-pressed="${c.key === cState.sortKey}">
      ${c.label}${c.key === cState.sortKey ? (cState.sortDir < 0 ? " ▼" : " ▲") : ""}
    </button></th>`).join("")}</tr>`;
  head.querySelectorAll("[data-sort]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.dataset.sort;
      if (cState.sortKey === key) cState.sortDir *= -1;
      else {
        cState.sortKey = key;
        const col = TRACKER_COLS.find((c) => c.key === key);
        cState.sortDir = key === "name" || key === "number" || col.lowerIsBetter ? 1 : -1;
      }
      renderTracker();
    });
  });

  // Team leader per column (highlight)
  const leaders = {};
  TRACKER_COLS.slice(2).forEach((c) => {
    const vals = cState.rows.map((r) => r[c.key]);
    leaders[c.key] = c.lowerIsBetter ? Math.min(...vals) : Math.max(...vals);
  });

  const rows = [...cState.rows].sort((a, b) => {
    const av = a[cState.sortKey];
    const bv = b[cState.sortKey];
    return (typeof av === "string" ? av.localeCompare(bv) : av - bv) * cState.sortDir;
  });

  const body = document.getElementById("trackerBody");
  body.innerHTML = rows.map((r) => `
    <tr data-id="${r.id}">
      <td class="tracker__num">#${r.number}</td>
      <td class="tracker__name"><a href="player.html?id=${r.id}">${escapeHTML(r.name)}</a></td>
      ${TRACKER_COLS.slice(2).map((c) => {
        const v = r[c.key];
        const txt = c.key === "gp" ? v : c.key === "fgp" || c.key === "ftp" ? `${v.toFixed(0)}%` : v.toFixed(1);
        const hi = c.key !== "gp" && v === leaders[c.key];
        return `<td class="${hi ? "tracker__hi" : ""}">${txt}</td>`;
      }).join("")}
    </tr>`).join("");
  body.querySelectorAll("tr").forEach((tr) => {
    tr.addEventListener("click", (e) => {
      if (!e.target.closest("a")) location.href = `player.html?id=${tr.dataset.id}`;
    });
  });
}

// ---------------------------------------------------------------------------
// FILTERS
// ---------------------------------------------------------------------------
function renderFilters(containerId, options, stateKey, onChange) {
  const wrap = document.getElementById(containerId);
  wrap.innerHTML = options.map((o) =>
    `<button type="button" class="pill-btn" data-val="${escapeHTML(o)}" aria-pressed="${o === cState[stateKey]}">${escapeHTML(o)}</button>`
  ).join("");
  wrap.querySelectorAll("[data-val]").forEach((btn) => {
    btn.addEventListener("click", () => {
      cState[stateKey] = btn.dataset.val;
      wrap.querySelectorAll("[data-val]").forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      onChange();
    });
  });
}

// ---------------------------------------------------------------------------
// PRACTICE PLAN
// ---------------------------------------------------------------------------
function savePlan() {
  localStorage.setItem(PLAN_KEY, JSON.stringify(cState.plan));
  renderPlan();
  renderDrills();
}

function renderPlan() {
  const drills = cState.plan.map((id) => cState.content.drills.find((d) => d.id === id)).filter(Boolean);
  const total = drills.reduce((s, d) => s + d.min, 0);
  document.getElementById("planMinutes").textContent = total;
  document.getElementById("planEmpty").classList.toggle("is-hidden", drills.length > 0);
  document.getElementById("planTimeline").innerHTML = drills.map((d) =>
    `<span data-cat="${d.cat}" style="--m:${d.min}" title="${escapeHTML(d.name)}"></span>`).join("");

  const list = document.getElementById("planList");
  list.innerHTML = drills.map((d, i) => `
    <li class="plan-item" data-cat="${d.cat}">
      <span class="plan-item__name"><small>${d.cat}</small>${escapeHTML(d.name)}</span>
      <span class="plan-item__min">${d.min} min</span>
      <span class="plan-item__actions">
        <button type="button" data-move="-1" data-i="${i}" aria-label="Move ${escapeHTML(d.name)} up">↑</button>
        <button type="button" data-move="1" data-i="${i}" aria-label="Move ${escapeHTML(d.name)} down">↓</button>
        <button type="button" data-remove="${i}" aria-label="Remove ${escapeHTML(d.name)}">✕</button>
      </span>
    </li>`).join("");

  list.querySelectorAll("[data-move]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const i = Number(btn.dataset.i);
      const j = i + Number(btn.dataset.move);
      if (j < 0 || j >= cState.plan.length) return;
      [cState.plan[i], cState.plan[j]] = [cState.plan[j], cState.plan[i]];
      savePlan();
    });
  });
  list.querySelectorAll("[data-remove]").forEach((btn) => {
    btn.addEventListener("click", () => {
      cState.plan.splice(Number(btn.dataset.remove), 1);
      savePlan();
    });
  });
}

// ---------------------------------------------------------------------------
// DRILLS
// ---------------------------------------------------------------------------
function renderDrills() {
  const grid = document.getElementById("drillGrid");
  const drills = cState.content.drills.filter((d) => cState.drillCat === "All" || d.cat === cState.drillCat);
  grid.innerHTML = drills.map((d) => {
    const inPlan = cState.plan.includes(d.id);
    return `
      <article class="drill ${inPlan ? "is-in-plan" : ""}" data-cat="${d.cat}">
        <div class="drill__top"><span>${d.cat}</span><span>${d.min} MIN</span></div>
        <h3 class="drill__name">${escapeHTML(d.name)}</h3>
        <p class="drill__purpose">${escapeHTML(d.purpose)}</p>
        <div class="drill__actions">
          <button type="button" class="drill__add" data-drill="${d.id}" aria-pressed="${inPlan}">${inPlan ? "✓ In plan" : "+ Add to plan"}</button>
          ${d.video ? `<button type="button" class="drill__link" data-video="${d.video}" data-title="${escapeHTML(d.name)}">▶ Film</button>` : ""}
          ${d.play ? `<a class="drill__link" href="../playbook.html#${d.play}">◎ Diagram</a>` : ""}
        </div>
      </article>`;
  }).join("");

  grid.querySelectorAll("[data-drill]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.drill;
      cState.plan = cState.plan.includes(id) ? cState.plan.filter((x) => x !== id) : [...cState.plan, id];
      savePlan();
    });
  });
  grid.querySelectorAll("[data-video]").forEach((btn) => {
    btn.addEventListener("click", () => openVideoDialog(document.getElementById("videoDialog"), btn.dataset.video, btn.dataset.title));
  });
}

// ---------------------------------------------------------------------------
// FILM
// ---------------------------------------------------------------------------
function renderFilm() {
  const grid = document.getElementById("filmGrid");
  const vids = cState.content.videos.filter((v) =>
    cState.filmCat === "All" || (cState.filmCat === "Shorts" ? v.type === "short" : v.system === cState.filmCat));
  grid.innerHTML = vids.map((v) => `
    <button type="button" class="film-card" data-yt="${v.ytId}" data-title="${escapeHTML(v.title)}">
      <div class="film-card__thumb">
        <span class="film-card__type ${v.type === "short" ? "film-card__type--short" : ""}">${v.type === "short" ? "QUICK CLIP" : "BREAKDOWN"}</span>
        <img src="https://i.ytimg.com/vi/${v.ytId}/hqdefault.jpg" alt="" loading="lazy">
      </div>
      <div class="film-card__body">
        <span>${escapeHTML(v.system)}</span>
        <strong>${escapeHTML(v.title)}</strong>
        <p>${escapeHTML(v.tldr)}</p>
      </div>
    </button>`).join("");
  grid.querySelectorAll("[data-yt]").forEach((card) => {
    card.addEventListener("click", () => openVideoDialog(document.getElementById("videoDialog"), card.dataset.yt, card.dataset.title));
  });
}
