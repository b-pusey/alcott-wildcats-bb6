// ============================================================================
// ALCOTT WILDCATS — SHARED HELPERS (dates, data loading, stat math)
// ============================================================================

const TIMEZONE = "America/Chicago";

// Resolve data paths whether the page lives at / or /coach/
const SITE_ROOT = location.pathname.includes("/coach/") ? "../" : "";

async function loadJSON(path) {
  const res = await fetch(`${SITE_ROOT}${path}`);
  if (!res.ok) throw new Error(`Failed to load ${path}`);
  return res.json();
}

function fmtDate(iso, options) {
  return new Intl.DateTimeFormat("en-US", { timeZone: TIMEZONE, ...options }).format(new Date(iso));
}

function fmtTime(iso) {
  return fmtDate(iso, { hour: "numeric", minute: "2-digit" });
}

function getChicagoDateKey(iso) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(new Date(iso));
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return `${map.year}-${map.month}-${map.day}`;
}

function formatCountdown(iso) {
  const diffMs = new Date(iso) - new Date();
  if (diffMs <= 0) return "GAME DAY";
  const days = Math.floor(diffMs / 86400000);
  const hours = Math.floor((diffMs / 3600000) % 24);
  if (days === 0) return `IN ${hours} HR${hours === 1 ? "" : "S"}`;
  if (days === 1) return "TOMORROW";
  return `IN ${days} DAYS`;
}

// Youth privacy: never store or render minors' full last names in the repo.
function publicName(p) {
  const init = p.lastInitial || (p.last ? p.last.charAt(0) : "");
  return init ? `${p.first} ${init}.` : p.first;
}

function fullName(p) {
  return publicName(p);
}

function escapeHTML(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

// ---------------------------------------------------------------------------
// STAT MATH
// ---------------------------------------------------------------------------
const STAT_KEYS = ["pts", "oreb", "dreb", "ast", "stl", "tov", "fouls", "fgm", "fga", "tpm", "tpa", "ftm", "fta", "putbacks", "pip"];

function sumLines(lines) {
  const t = Object.fromEntries(STAT_KEYS.map((k) => [k, 0]));
  lines.forEach((l) => STAT_KEYS.forEach((k) => (t[k] += l[k] || 0)));
  t.reb = t.oreb + t.dreb;
  return t;
}

function pct(made, att) {
  return att ? (made / att) * 100 : 0;
}

function round1(n) {
  return Math.round(n * 10) / 10;
}

// Team box score per game, derived from player lines (keeps numbers consistent).
function teamGameTotals(statsData) {
  return statsData.games.map((g) => ({
    gameId: g.gameId,
    opponent: g.opponent,
    oppPts: g.oppPts,
    ...sumLines(g.players)
  }));
}

function openVideoDialog(dialog, ytId, title) {
  dialog.querySelector("h3").textContent = title;
  dialog.querySelector(".video-dialog__frame").innerHTML = `
    <iframe src="https://www.youtube.com/embed/${ytId}?autoplay=1&rel=0" title="${escapeHTML(title)}"
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`;
  dialog.showModal();
}

function wireVideoDialog(dialog) {
  dialog.querySelector("[data-close]").addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => {
    dialog.querySelector(".video-dialog__frame").innerHTML = "";
  });
}

// ---------------------------------------------------------------------------
// SHARED PRACTICE RSVP MODAL & BADGE HELPER
// ---------------------------------------------------------------------------
const TEAMSNAP_PRACTICE_IDS = {
  "2026-12-15": "377405415",
  "2026-12-18": "377405420",
  "2026-12-31": "377590825",
  "2027-01-02": "377590826",
  "2027-01-05": "377405421",
  "2027-01-08": "377405422",
  "2027-01-12": "377405423",
  "2027-01-15": "377405424",
  "2027-01-19": "377405425",
  "2027-01-22": "377405426",
  "2027-01-26": "377405427",
  "2027-02-02": "377405428",
  "2027-02-05": "377405429",
  "2027-02-09": "377405430",
  "2027-02-12": "377405432",
  "2027-02-16": "377405433",
  "2027-02-19": "377405434",
  "2027-02-26": "377405435"
};

function summarizeRsvp(players, statusMap) {
  let cIn = 0, cOut = 0, cMaybe = 0, cNone = 0;
  players.forEach((p) => {
    const s = (statusMap && statusMap[p.id]) || "none";
    if (s === "in") cIn++;
    else if (s === "out") cOut++;
    else if (s === "maybe") cMaybe++;
    else cNone++;
  });
  return { in: cIn, out: cOut, maybe: cMaybe, none: cNone, responded: cIn + cOut + cMaybe };
}

function openPracticeRsvpModal(practice, players, statusMap) {
  let dlg = document.getElementById("practiceRsvpDialog");
  if (!dlg) {
    dlg = document.createElement("dialog");
    dlg.id = "practiceRsvpDialog";
    dlg.className = "prsvp-dialog";
    dlg.addEventListener("click", (e) => {
      if (e.target === dlg) dlg.close();
    });
    document.body.appendChild(dlg);
  }

  const order = { in: 0, maybe: 1, none: 2, out: 3 };
  const labels = { in: "IN", maybe: "MAYBE", out: "OUT", none: "NO REPLY" };
  const rows = players
    .map((p) => ({ ...p, status: (statusMap && statusMap[p.id]) || "none" }))
    .sort((a, b) => order[a.status] - order[b.status] || a.number - b.number);
  const c = summarizeRsvp(players, statusMap);

  const dateStr = fmtDate(practice.start, { weekday: "short", month: "short", day: "numeric" });
  const timeStr = practice.timeLabel || fmtTime(practice.start);
  const tsUrl = /^\d+$/.test(practice.id)
    ? `https://go.teamsnap.com/10827998/schedule/view_event/${practice.id}`
    : "https://go.teamsnap.com/10827998/schedule?mode=list&pageSize=30";

  dlg.innerHTML = `
    <div class="prsvp-dialog__inner">
      <div class="prsvp-dialog__head">
        <div>
          <h3 class="prsvp-dialog__title">🏀 PRACTICE · ${escapeHTML(dateStr.toUpperCase())}</h3>
          <p class="prsvp-dialog__sub">${escapeHTML(timeStr)} · ${escapeHTML(practice.location)}</p>
        </div>
        <button type="button" class="icon-btn" data-close aria-label="Close">✕</button>
      </div>
      <div class="prsvp-dialog__actions">
        <a href="${practice.mapsUrl}" target="_blank" rel="noopener" class="prsvp-btn">📍 Directions ↗</a>
        <a href="${tsUrl}" target="_blank" rel="noopener" class="prsvp-btn">Update RSVP on TeamSnap ↗</a>
      </div>
      <div class="prsvp-summary">
        <span class="s-in">${c.in} IN</span>
        <span class="s-out">${c.out} OUT</span>
        <span class="s-none">${c.none + c.maybe} NO REPLY</span>
      </div>
      <ul class="prsvp-list">
        ${rows.map((r) => `
          <li class="prsvp-row">
            <span class="prsvp-row__num">#${r.number}</span>
            <span>${escapeHTML(publicName(r))}</span>
            <span class="prsvp-pill prsvp-pill--${r.status}">${labels[r.status]}</span>
          </li>`).join("")}
      </ul>
    </div>`;

  dlg.querySelector("[data-close]").addEventListener("click", () => dlg.close());
  dlg.showModal();
}
