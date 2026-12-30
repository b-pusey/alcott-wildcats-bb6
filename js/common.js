// ============================================================================
// ALCOTT WILDCATS — SHARED HELPERS (dates, data loading, stat math)
// ============================================================================

const TIMEZONE = "America/Chicago";

// Resolve data paths whether the page lives at / or /coach/
const SITE_ROOT = location.pathname.includes("/coach/") ? "../" : "";

async function loadJSON(path) {
  const res = await fetch(`${SITE_ROOT}${path}`, { cache: "no-cache" });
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
const STAT_KEYS = ["pts", "oreb", "dreb", "ast", "stl", "blk", "tov", "fouls", "fgm", "fga", "tpm", "tpa", "ftm", "fta", "pip"];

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

// Fallback interactive monochrome street map when schedule.js is not loaded (e.g. practice.html)
const SHARED_VENUE_MAP = (() => {
  const COORDS = [
    { match: "alcott", lat: 41.9301, lng: -87.6463 },
    { match: "kilbourn", lat: 41.9447, lng: -87.7400 },
    { match: "horner", lat: 41.9598, lng: -87.6976 },
    { match: "welles", lat: 41.9631, lng: -87.6873 },
    { match: "gill", lat: 41.9544, lng: -87.6512 },
    { match: "chase", lat: 41.9675, lng: -87.6693 },
    { match: "rpms", lat: 41.9799, lng: -87.6746 },
    { match: "oscar mayer", lat: 41.9234, lng: -87.6579 },
    { match: "ray", lat: 41.9228, lng: -87.6531 },
    { match: "brian", lat: 41.8975, lng: -87.6315 },
    { match: "clark", lat: 41.8975, lng: -87.6315 }
  ];

  function coordsFor(location) {
    const low = (location || "").toLowerCase();
    return COORDS.find((v) => low.includes(v.match)) || COORDS[0];
  }

  function latLngToPx(lat, lng, z) {
    const scale = 256 * Math.pow(2, z);
    const x = ((lng + 180) / 360) * scale;
    const latRad = (lat * Math.PI) / 180;
    const y = ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * scale;
    return { x, y };
  }

  function render(location, mapsUrl) {
    const { lat, lng } = coordsFor(location);
    return `
      <div class="pdet-map" data-vmap data-lat="${lat}" data-lng="${lng}" role="region" aria-label="Interactive street map of ${escapeHTML(location)}">
        <div class="vmap__viewport">
          <div class="vmap__tiles"></div>
          <div class="vmap__pin" aria-hidden="true">
            <span class="vmap__pulse"></span>
            <div class="vmap__drop">
              <div class="vmap__badge">
                <img src="${SITE_ROOT}assets/wildcat-mascot.png" alt="">
              </div>
            </div>
          </div>
        </div>
        <div class="vmap__vignette" aria-hidden="true"></div>
        <a href="${mapsUrl}" target="_blank" rel="noopener" class="vmap__chip">${escapeHTML(location)} · Maps ↗</a>
        <div class="vmap__controls" aria-label="Map zoom controls">
          <button type="button" class="vmap__ctrl" data-vmap-zoom="in" aria-label="Zoom in" title="Zoom in">+</button>
          <button type="button" class="vmap__ctrl" data-vmap-zoom="out" aria-label="Zoom out" title="Zoom out">−</button>
          <button type="button" class="vmap__ctrl vmap__ctrl--reset" data-vmap-reset aria-label="Recenter on venue" title="Recenter">⌖</button>
        </div>
        <span class="vmap__attr" aria-hidden="true">© Esri</span>
      </div>`;
  }

  function init(rootEl) {
    const mapEl = rootEl?.querySelector("[data-vmap]");
    if (!mapEl) return;

    const venueLat = Number(mapEl.dataset.lat);
    const venueLng = Number(mapEl.dataset.lng);
    const tilesEl = mapEl.querySelector(".vmap__tiles");
    const pinEl = mapEl.querySelector(".vmap__pin");
    const viewport = mapEl.querySelector(".vmap__viewport");
    const btnIn = mapEl.querySelector('[data-vmap-zoom="in"]');
    const btnOut = mapEl.querySelector('[data-vmap-zoom="out"]');
    const btnReset = mapEl.querySelector("[data-vmap-reset]");

    const MIN_Z = 13;
    const MAX_Z = 18;
    const DEFAULT_Z = 16;

    let z = DEFAULT_Z;
    let panX = 0;
    let panY = 0;
    let dragging = false;
    let pointerId = null;
    let lastX = 0;
    let lastY = 0;

    const hosts = ["server.arcgisonline.com", "services.arcgisonline.com"];

    function draw() {
      const venuePx = latLngToPx(venueLat, venueLng, z);
      const centerX = venuePx.x + panX;
      const centerY = venuePx.y + panY;

      const cx = Math.floor(centerX / 256);
      const cy = Math.floor(centerY / 256);
      const ox = centerX - cx * 256;
      const oy = centerY - cy * 256;

      const cols = 5;
      const rows = 3;
      const halfCols = Math.floor(cols / 2);
      const halfRows = Math.floor(rows / 2);
      const shiftX = Math.round(-(halfCols * 256 + ox));
      const shiftY = Math.round(-(halfRows * 256 + oy));

      tilesEl.style.transform = `translate(${shiftX}px, ${shiftY}px)`;
      const key = `${z}:${cx}:${cy}`;
      if (tilesEl.dataset.tileKey !== key) {
        tilesEl.dataset.tileKey = key;
        let html = "";
        for (let dy = -halfRows; dy <= halfRows; dy++) {
          for (let dx = -halfCols; dx <= halfCols; dx++) {
            const tx = cx + dx;
            const ty = cy + dy;
            const host = hosts[Math.abs(tx + ty) & 1];
            html += `<img class="vmap__tile" src="https://${host}/ArcGIS/rest/services/World_Street_Map/MapServer/tile/${z}/${ty}/${tx}" alt="" draggable="false">`;
          }
        }
        tilesEl.innerHTML = html;
      }

      pinEl.style.transform = `translate(calc(-50% + ${Math.round(-panX)}px), calc(-100% + ${Math.round(-panY)}px))`;
      btnIn.disabled = z >= MAX_Z;
      btnOut.disabled = z <= MIN_Z;
    }

    function setZoom(nextZ) {
      const clamped = Math.max(MIN_Z, Math.min(MAX_Z, nextZ));
      if (clamped === z) return;
      const factor = Math.pow(2, clamped - z);
      panX *= factor;
      panY *= factor;
      z = clamped;
      draw();
    }

    btnIn.addEventListener("click", (e) => {
      e.stopPropagation();
      setZoom(z + 1);
    });
    btnOut.addEventListener("click", (e) => {
      e.stopPropagation();
      setZoom(z - 1);
    });
    btnReset.addEventListener("click", (e) => {
      e.stopPropagation();
      z = DEFAULT_Z;
      panX = 0;
      panY = 0;
      draw();
    });

    viewport.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      dragging = true;
      pointerId = e.pointerId;
      lastX = e.clientX;
      lastY = e.clientY;
      viewport.setPointerCapture(e.pointerId);
      viewport.classList.add("is-dragging");
    });

    viewport.addEventListener("pointermove", (e) => {
      if (!dragging || e.pointerId !== pointerId) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      panX = Math.max(-700, Math.min(700, panX - dx));
      panY = Math.max(-450, Math.min(450, panY - dy));
      draw();
    });

    const endDrag = (e) => {
      if (!dragging || e.pointerId !== pointerId) return;
      dragging = false;
      pointerId = null;
      if (viewport.hasPointerCapture(e.pointerId)) viewport.releasePointerCapture(e.pointerId);
      viewport.classList.remove("is-dragging");
    };
    viewport.addEventListener("pointerup", endDrag);
    viewport.addEventListener("pointercancel", endDrag);

    viewport.addEventListener("dblclick", () => setZoom(z + 1));
    viewport.addEventListener("wheel", (e) => {
      e.preventDefault();
      setZoom(z + (e.deltaY < 0 ? 1 : -1));
    }, { passive: false });

    draw();
  }

  return { render, init };
})();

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
  const tsUrl = "https://go.teamsnap.com/10827998/availability";

  const mapHtml = typeof window.renderVenueMap === "function"
    ? window.renderVenueMap(practice.location, practice.mapsUrl)
    : SHARED_VENUE_MAP.render(practice.location, practice.mapsUrl);

  dlg.innerHTML = `
    <div class="prsvp-dialog__inner">
      <div class="prsvp-dialog__head">
        <div>
          <h3 class="prsvp-dialog__title">🏀 PRACTICE · ${escapeHTML(dateStr.toUpperCase())}</h3>
          <p class="prsvp-dialog__sub">${escapeHTML(timeStr)} · ${escapeHTML(practice.location)}</p>
          ${practice.address ? `<p class="prsvp-dialog__addr">${escapeHTML(practice.address)}</p>` : ""}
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
      <div class="prsvp-map-wrap">
        ${mapHtml}
      </div>
    </div>`;

  dlg.querySelector("[data-close]").addEventListener("click", () => dlg.close());
  if (typeof window.initVenueMap === "function") {
    window.initVenueMap(dlg);
  } else {
    SHARED_VENUE_MAP.init(dlg);
  }
  dlg.showModal();
}

// ---------------------------------------------------------------------------
// SMOOTH NATIVE STICKY HEADER OFFSET (ZERO SCROLL JUMP ON MOBILE & LANDSCAPE)
// ---------------------------------------------------------------------------
document.addEventListener("DOMContentLoaded", () => {
  const header = document.querySelector(".site-header");
  const nav = header?.querySelector(".site-nav");
  if (!header || !nav) return;

  const syncOffset = () => {
    const compactViewport = window.innerWidth <= 960 || window.innerHeight <= 520;
    if (!compactViewport) {
      header.style.setProperty("--header-brand-offset", "0px");
      document.documentElement.style.setProperty("--sticky-nav-h", `${Math.round(header.offsetHeight)}px`);
      return;
    }
    const headerRect = header.getBoundingClientRect();
    const navRect = nav.getBoundingClientRect();
    const brandOffset = Math.max(0, Math.round(navRect.top - headerRect.top - 5));
    const navHeight = Math.max(36, Math.round(headerRect.bottom - navRect.top + 5));
    header.style.setProperty("--header-brand-offset", `${brandOffset}px`);
    document.documentElement.style.setProperty("--sticky-nav-h", `${navHeight}px`);
  };

  syncOffset();
  window.addEventListener("resize", syncOffset, { passive: true });
  window.addEventListener("orientationchange", () => setTimeout(syncOffset, 120), { passive: true });
});
