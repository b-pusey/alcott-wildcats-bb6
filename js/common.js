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

// Public pages show first name + last initial; coach pages show full names.
function publicName(p) {
  return `${p.first} ${p.last.charAt(0)}.`;
}

function fullName(p) {
  return `${p.first} ${p.last}`;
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
