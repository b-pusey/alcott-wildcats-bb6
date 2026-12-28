// ============================================================================
// SEASON SCHEDULE — ZERO-SCROLL GAME-DAY DECK + FUN MASCOT CALENDAR + RECORDS
// ============================================================================

const CALENDAR_MONTHS = [
  { year: 2026, month: 11, label: "Dec 2026" },
  { year: 2027, month: 0, label: "Jan 2027" },
  { year: 2027, month: 1, label: "Feb 2027" },
  { year: 2027, month: 2, label: "Mar 2027" }
];

const ALCOTT_GYM_MAPS =
  "https://www.google.com/maps/search/?api=1&query=Alcott+Elementary+School+2625+N+Orchard+St+Chicago+IL";
const RAY_DEPAUL_MAPS =
  "https://www.google.com/maps/search/?api=1&query=Ray+Meyer+Fitness+and+Recreation+Center+2235+N+Sheffield+Ave+Chicago+IL";
const BRIANS_CHURCH_MAPS =
  "https://www.google.com/maps/search/?api=1&query=822+N+Clark+St+Chicago+IL";

const state = {
  games: [],
  practices: [],
  allEvents: [],
  standings: {},
  roster: [],
  gameRsvp: {},
  practiceRsvp: {},
  filter: "all", // "all" | "game" | "practice"
  view: "list",
  calMonthIndex: 1, // Default Calendar to January 2027 (tip-off month!)
  selectedCalDateKey: null,
  selectedEventKey: null,
  selectedGameId: null,
  selectedPracticeId: null
};

const CPS_SKIP_DATES = new Set(["2027-01-29", "2027-02-23"]);

// Pre-break week (Dec 15 & Dec 18, 2026) + winter break + regular season (Jan 5 – Feb 26, 2027, CST)
function buildSeasonPractices() {
  const practices = [];
  const makePractice = (ymd, isTue) => ({
    id: TEAMSNAP_PRACTICE_IDS[ymd] || `practice-${ymd}`,
    eventType: "practice",
    start: `${ymd}T${isTue ? "16:15:00" : "15:00:00"}-06:00`,
    end: `${ymd}T${isTue ? "17:30:00" : "16:15:00"}-06:00`,
    shortTime: isTue ? "4:15p" : "3:00p",
    location: "Alcott Elementary Gym",
    address: "2625 N Orchard St, Chicago, IL",
    shortLocation: "Alcott Gym",
    calLocation: "Alcott",
    isAltLocation: false,
    mapsUrl: ALCOTT_GYM_MAPS
  });

  practices.push(makePractice("2026-12-15", true));
  practices.push(makePractice("2026-12-18", false));

  // Winter break special practices
  practices.push({
    id: "377590825",
    eventType: "practice",
    start: "2026-12-31T09:30:00-06:00",
    end: "2026-12-31T12:00:00-06:00",
    shortTime: "9:30a–12p",
    timeLabel: "9:30 AM–12:00 PM",
    location: "The Ray",
    address: "2235 N Sheffield Ave, Chicago, IL",
    shortLocation: "The Ray",
    isAltLocation: true,
    mapsUrl: RAY_DEPAUL_MAPS
  });
  practices.push({
    id: "377590826",
    eventType: "practice",
    start: "2027-01-02T09:00:00-06:00",
    end: "2027-01-02T12:00:00-06:00",
    shortTime: "9a–12p",
    timeLabel: "9:00 AM–12:00 PM",
    location: "Brian's Church",
    address: "822 N Clark St, Chicago, IL",
    shortLocation: "Brian's Church",
    isAltLocation: true,
    mapsUrl: BRIANS_CHURCH_MAPS
  });

  const end = new Date("2027-02-26T12:00:00Z");
  for (let d = new Date("2027-01-05T12:00:00Z"); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
    const dow = d.getUTCDay();
    if (dow !== 2 && dow !== 5) continue;
    const ymd = d.toISOString().slice(0, 10);
    if (CPS_SKIP_DATES.has(ymd)) continue;
    practices.push(makePractice(ymd, dow === 2));
  }
  return practices;
}

function teamRecord(school) {
  return state.standings[school]?.record || "0-0";
}

// Exact Chicago venue coordinates for clean monochrome street map + Wildcat pin
const VENUE_COORDS = [
  { match: "alcott", lat: 41.9301, lng: -87.6463 },
  { match: "kilbourn", lat: 41.9447, lng: -87.7400 },
  { match: "welles", lat: 41.9631, lng: -87.6873 },
  { match: "gill", lat: 41.9544, lng: -87.6512 },
  { match: "chase", lat: 41.9675, lng: -87.6693 },
  { match: "rpms", lat: 41.9799, lng: -87.6746 },
  { match: "oscar mayer", lat: 41.9234, lng: -87.6579 },
  { match: "ray", lat: 41.9228, lng: -87.6531 },
  { match: "brian", lat: 41.8975, lng: -87.6315 },
  { match: "clark", lat: 41.8975, lng: -87.6315 },
  { match: "horner", lat: 41.9598, lng: -87.6976 }
];

function coordsForVenue(location) {
  const low = (location || "").toLowerCase();
  const hit = VENUE_COORDS.find((v) => low.includes(v.match));
  return hit || VENUE_COORDS[0];
}

// Interactive monochrome street-level venue map (pan, +/- zoom, wheel zoom, anchored blue Wildcat pin)
function renderVenueMap(location, mapsUrl) {
  const { lat, lng } = coordsForVenue(location);
  return `
    <div class="pdet-map" data-vmap data-lat="${lat}" data-lng="${lng}" role="region" aria-label="Interactive street map of ${escapeHTML(location)}">
      <div class="vmap__viewport">
        <div class="vmap__tiles"></div>
        <div class="vmap__pin" aria-hidden="true">
          <span class="vmap__pulse"></span>
          <div class="vmap__drop">
            <div class="vmap__badge">
              <img src="assets/wildcat-mascot.png" alt="">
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

function latLngToWorldPx(lat, lng, z) {
  const scale = 256 * Math.pow(2, z);
  const x = ((lng + 180) / 360) * scale;
  const latRad = (lat * Math.PI) / 180;
  const y = ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * scale;
  return { x, y };
}

function initVenueMap(rootEl) {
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
  let panX = 0; // pixel offset of center relative to venue
  let panY = 0;
  let dragging = false;
  let pointerId = null;
  let lastX = 0;
  let lastY = 0;

  const hosts = ["server.arcgisonline.com", "services.arcgisonline.com"];

  function draw() {
    const venuePx = latLngToWorldPx(venueLat, venueLng, z);
    const centerX = venuePx.x + panX;
    const centerY = venuePx.y + panY;

    const cx = Math.floor(centerX / 256);
    const cy = Math.floor(centerY / 256);
    const ox = centerX - cx * 256;
    const oy = centerY - cy * 256;

    // 5x3 grid (1280x768) gives generous pan buffer on wide cards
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

    // Keep blue Wildcat pin anchored to exact venue lat/lng as user pans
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

document.addEventListener("DOMContentLoaded", async () => {
  const [schedule, standings, roster, rsvp] = await Promise.all([
    loadJSON("data/schedule.json"),
    loadJSON("data/standings.json").catch(() => ({ teams: {} })),
    loadJSON("data/roster.json").catch(() => ({ players: [] })),
    loadJSON("data/rsvp.json").catch(() => ({ games: {}, practices: {} }))
  ]);

  state.standings = standings.teams || {};
  state.roster = roster.players || [];
  state.gameRsvp = rsvp.games || {};
  state.practiceRsvp = rsvp.practices || {};
  const sortByStart = (a, b) =>
    (a.isTbc || !a.start ? Infinity : new Date(a.start)) -
    (b.isTbc || !b.start ? Infinity : new Date(b.start));

  state.games = schedule.games
    .filter((g) => !g.canceled)
    .map((g) => ({ ...g, eventType: "game" }))
    .sort(sortByStart);
  state.practices = buildSeasonPractices();
  state.allEvents = [...state.games, ...state.practices].sort(sortByStart);

  document.getElementById("countGames").textContent = state.games.length;
  document.getElementById("countPractices").textContent = state.practices.length;

  // Default calendar month to the next upcoming game's month
  const upcoming = getNextUpcoming(state.games);
  if (upcoming) {
    const key = getChicagoDateKey(upcoming.start);
    const [y, m] = key.split("-").map(Number);
    const mIdx = CALENDAR_MONTHS.findIndex((cm) => cm.year === y && cm.month === m - 1);
    if (mIdx >= 0) state.calMonthIndex = mIdx;
  }

  updateHeaderCount();
  renderAllEventsPanel();
  renderGamesPanel();
  renderPracticesPanel();
  renderCalendar();
  bindControls();
});

function eventKey(ev) {
  return `${ev.eventType}:${ev.id}`;
}

function getNextUpcoming(list) {
  const now = new Date();
  return list.find((ev) => !ev.isTbc && ev.end && new Date(ev.end) > now)
    || list.find((ev) => !ev.isTbc && ev.start)
    || list[0];
}

function updateHeaderCount() {
  const el = document.getElementById("scheduleTotalCount");
  if (!el) return;
  if (state.filter === "game") el.textContent = `Games ${state.games.length}`;
  else if (state.filter === "practice") el.textContent = `Practices ${state.practices.length}`;
  else el.textContent = `All ${state.allEvents.length}`;
}

function renderGamesPanel() {
  const container = document.getElementById("gamesList");
  container.innerHTML = "";
  const nextGame = getNextUpcoming(state.games);
  if (!state.selectedGameId && nextGame) {
    state.selectedGameId = nextGame.id;
  }

  state.games.forEach((g) => {
    const opp = getOpponentMeta(g.opponent);
    const rec = teamRecord(opp.school);
    const isTbc = Boolean(g.isTbc || !g.start);
    const isNext = nextGame && g.id === nextGame.id;
    const isPast = !isTbc && g.end && new Date(g.end) < new Date();
    const isSelected = state.filter === "game" && state.selectedGameId === g.id;
    const href = `game.html?id=${g.id}`;
    const dayStr = isTbc ? "DATE" : fmtDate(g.start, { weekday: "short" }).toUpperCase();
    const mdStr = isTbc ? (g.dateLabel || "TBC") : fmtDate(g.start, { month: "short", day: "2-digit" }).toUpperCase();
    const timeStr = isTbc ? (g.timeLabel || "TBC") : fmtTime(g.start);

    const row = document.createElement("div");
    row.className = `game-item ${isNext ? "is-next" : ""} ${isPast ? "is-past" : ""} ${isSelected ? "is-selected" : ""}`;
    row.style.setProperty("--opp", opp.primary);
    row.setAttribute("role", "listitem");

    row.innerHTML = `
      <div class="gi-date">
        <span>${dayStr}</span>
        <strong>${mdStr}</strong>
      </div>
      <div class="gi-mascot" aria-hidden="true">${renderMascotSVG(opp)}</div>
      <div class="gi-opp">
        <span class="gi-vs">vs.</span>
        <a class="gi-name" href="${href}">${escapeHTML(opp.school)}</a>
        ${g.isScrimmage
          ? `<span class="gi-record">SCRIMMAGE</span>`
          : `<span class="gi-record">(${escapeHTML(rec)})</span>`}
        <span class="gi-mascot-name">${escapeHTML(opp.mascot)}</span>
        ${isNext ? `<span class="gi-next">NEXT</span>` : ""}
      </div>
      <span class="gi-time">${escapeHTML(timeStr)}</span>
      <a class="gi-loc" href="${g.mapsUrl}" target="_blank" rel="noopener">${escapeHTML(g.location)} ↗</a>
      <span class="gi-chev" aria-hidden="true">›</span>`;

    row.addEventListener("click", (e) => {
      if (e.target.closest("a.gi-loc")) return;
      if (state.filter === "game") {
        e.preventDefault();
        state.selectedGameId = g.id;
        renderGamesPanel();
        renderGameDetailPanel();
      } else if (!e.target.closest("a")) {
        location.href = href;
      }
    });
    container.appendChild(row);
  });

  // Playoffs TBD row after March 1
  const playoffs = document.createElement("div");
  playoffs.className = "game-item game-item--playoffs";
  playoffs.setAttribute("role", "listitem");
  playoffs.innerHTML = `
    <div class="gi-date">
      <span>POSTSEASON</span>
      <strong>MAR TBD</strong>
    </div>
    <div class="gi-mascot" aria-hidden="true">🏆</div>
    <div class="gi-opp">
      <span class="gi-name" style="color: var(--wildcat-gold);">PLAYOFFS</span>
    </div>
    <span class="gi-time" style="color: var(--text-muted);">TBD</span>
    <span class="gi-loc">Matchup &amp; Gym TBD</span>
    <span></span>`;
  container.appendChild(playoffs);

  if (state.filter === "game") {
    renderGameDetailPanel();
  }
}

function renderGameDetailPanel() {
  const panel = document.getElementById("gameDetailPanel");
  if (!panel) return;
  const g = state.games.find((x) => x.id === state.selectedGameId) || getNextUpcoming(state.games);
  if (!g) return;
  renderGameDetailInto(panel, g);
}

function renderGameDetailInto(panel, g, { isOverallNext = false } = {}) {
  const opp = getOpponentMeta(g.opponent);
  const rec = teamRecord(opp.school);
  const now = new Date();
  const nextGame = getNextUpcoming(state.games);
  const isTbc = Boolean(g.isTbc || !g.start);
  const isNext = isOverallNext || (nextGame && g.id === nextGame.id);
  const isPast = !isTbc && g.end && new Date(g.end) < now;

  const dateLong = isTbc ? (g.dateLabel || "TBC") : fmtDate(g.start, { weekday: "short", month: "short", day: "numeric" }).toUpperCase();
  const timeText = isTbc ? (g.timeLabel || "TBC") : fmtTime(g.start);
  const arriveText = !isTbc && g.arrival ? `Arrive ${fmtTime(g.arrival)}` : "";
  const countdown = isTbc ? "DATE & TIME TBC" : isPast ? "COMPLETED" : formatCountdown(g.start);
  const statusPill = isOverallNext
    ? (g.isScrimmage ? "NEXT UP · SCRIMMAGE" : "NEXT UP · GAME")
    : g.isScrimmage
      ? "SCRIMMAGE"
      : isNext
        ? "NEXT GAME"
        : isPast
          ? "PAST GAME"
          : "UPCOMING GAME";

  const rsvpMap = state.gameRsvp[g.id] || {};
  const c = summarizeRsvp(state.roster, rsvpMap);
  const total = Math.max(1, state.roster.length);
  const tsUrl = "https://go.teamsnap.com/10827998/availability";

  const order = { in: 0, maybe: 1, none: 2, out: 3 };
  const label = { in: "IN", maybe: "MAYBE", out: "OUT", none: "NO REPLY" };
  const rows = [...state.roster]
    .map((pl) => ({ ...pl, status: rsvpMap[pl.id] || "none" }))
    .sort((a, b) => (order[a.status] ?? 2) - (order[b.status] ?? 2) || a.number - b.number);

  panel.style.setProperty("--opp", opp.primary);
  panel.style.setProperty("--opp-dark", opp.dark);
  panel.style.setProperty("--opp-accent", opp.accent);
  panel.innerHTML = `
    <div class="pdet-hero gdet-hero">
      <div class="pdet-hero__top">
        <span class="pdet-pill ${isNext ? "pdet-pill--gold" : ""}">${statusPill}</span>
        <span class="pdet-countdown">${countdown}</span>
      </div>
      <div class="gdet-matchup">
        <div class="gdet-mascot" aria-hidden="true">${renderMascotSVG(opp)}</div>
        <div class="gdet-title">
          <div class="gdet-opp-line">
            <span class="gi-vs">vs.</span>
            <h2>${escapeHTML(opp.school)}</h2>
          </div>
          <span class="gdet-sub">${escapeHTML(opp.mascot.toUpperCase())} ${g.isScrimmage ? "· SCRIMMAGE" : `(${escapeHTML(rec)})`}</span>
        </div>
        <div class="gdet-when">
          <strong>${dateLong}</strong>
          <span>${escapeHTML(timeText)}</span>
          ${arriveText ? `<small>${escapeHTML(arriveText)}</small>` : ""}
        </div>
      </div>
      <a href="${g.mapsUrl}" target="_blank" rel="noopener" class="pdet-loc-card">
        <span>GYM · <strong>${escapeHTML(g.location)}</strong></span>
        <span aria-hidden="true">Directions ↗</span>
      </a>
    </div>

    <div class="gdet-actions">
      <a href="game.html?id=${g.id}" class="gdet-gameday-btn">
        <span class="gdet-gameday-btn__bg" aria-hidden="true">
          <span class="gdet-gameday-btn__half gdet-gameday-btn__half--left"></span>
          <span class="gdet-gameday-btn__half gdet-gameday-btn__half--right"></span>
          <span class="gdet-gameday-btn__slash"></span>
        </span>
        <span class="gdet-gameday-btn__content">
          <span class="gdet-gameday-btn__badge" aria-hidden="true">
            <img src="assets/wildcat-mascot.png" alt="" width="20" height="20">
          </span>
          <span class="gdet-gameday-btn__label">GAME DAY</span>
          <span class="gdet-gameday-btn__opp" aria-hidden="true">${renderMascotSVG(opp)}</span>
          <span class="gdet-gameday-btn__arrow" aria-hidden="true">›</span>
        </span>
      </a>
      <a href="${tsUrl}" target="_blank" rel="noopener" class="pdet-cta pdet-cta--rsvp">UPDATE RSVP ↗</a>
    </div>

    <div class="pdet-rsvp">
      <div class="pdet-rsvp__head">
        <h3>ROSTER RSVP</h3>
        <div class="pdet-counts">
          <span class="rc-in"><strong>${c.in}</strong> IN</span>
          <span class="rc-out"><strong>${c.out}</strong> OUT</span>
          <span class="rc-none"><strong>${c.none}</strong> ?</span>
        </div>
      </div>
      <div class="pdet-bar" aria-hidden="true">
        <span class="pdet-bar__in" style="flex:${c.in} 0 0"></span>
        <span class="pdet-bar__out" style="flex:${c.out} 0 0"></span>
        <span class="pdet-bar__none" style="flex:${c.none || (c.in + c.out ? 0 : total)} 0 0"></span>
      </div>
      <ul class="pdet-roster">
        ${rows.map((r) => `
          <li class="pdet-row pdet-row--${r.status}">
            <span class="pdet-row__num">#${r.number}</span>
            <span class="pdet-row__name">${escapeHTML(publicName(r))}</span>
            <span class="pdet-row__pill">${label[r.status] || "NO REPLY"}</span>
          </li>`).join("")}
      </ul>
      ${renderVenueMap(g.location, g.mapsUrl)}
    </div>
  `;
  initVenueMap(panel);
}

function renderPracticesPanel() {
  const container = document.getElementById("practicesList");
  container.innerHTML = "";
  const now = new Date();
  const nextPractice = getNextUpcoming(state.practices);
  if (!state.selectedPracticeId && nextPractice) {
    state.selectedPracticeId = nextPractice.id;
  }

  let lastMonthGroup = "";

  state.practices.forEach((p) => {
    const isNext = nextPractice && p.id === nextPractice.id;
    const isPast = new Date(p.end) < now;
    const isSelected = state.filter === "practice" && state.selectedPracticeId === p.id;
    const dayStr = fmtDate(p.start, { weekday: "short" }).toUpperCase();
    const mdStr = fmtDate(p.start, { month: "short", day: "2-digit" }).toUpperCase();

    // Month group headers (only visible in full Practices Command Center mode)
    const monthKey = fmtDate(p.start, { month: "long", year: "numeric" }).toUpperCase();
    const groupLabel = monthKey.startsWith("DECEMBER") ? "DECEMBER · WINTER BREAK" : monthKey;
    if (groupLabel !== lastMonthGroup) {
      lastMonthGroup = groupLabel;
      const divider = document.createElement("div");
      divider.className = "prac-month-head";
      divider.textContent = groupLabel;
      container.appendChild(divider);
    }

    const item = document.createElement("button");
    item.type = "button";
    item.className = `practice-chip ${isNext ? "is-next-practice" : ""} ${isPast ? "is-past" : ""} ${isSelected ? "is-selected" : ""} ${p.isAltLocation ? "is-alt-chip" : ""}`;
    item.setAttribute("role", "listitem");

    const rsvpMap = state.practiceRsvp[p.id] || {};
    const c = summarizeRsvp(state.roster, rsvpMap);
    const timeText = p.timeLabel || fmtTime(p.start);

    // Clean, non-repetitive metadata: only show venue when it's a special/holiday gym,
    // and only show RSVP pill when responses exist or on the next upcoming practice.
    let badgeHtml = "";
    if (isNext) {
      badgeHtml = `<span class="pc-badge pc-badge--next">NEXT</span>`;
    } else if (c.responded) {
      badgeHtml = `<span class="rsvp-mini">${c.in} IN${c.out ? ` · ${c.out} OUT` : ""}</span>`;
    }

    const locHtml = `<span class="pc-loc ${p.isAltLocation ? "is-alt-loc" : ""}">${p.isAltLocation ? "★ " : ""}${escapeHTML(p.shortLocation || p.location)}</span>`;

    item.innerHTML = `
      <div class="pc-date">
        <span>${dayStr}</span>
        <strong>${mdStr}</strong>
      </div>
      <div class="pc-meta">
        <span class="pc-time">${escapeHTML(timeText)} ${badgeHtml}</span>
        ${locHtml}
      </div>`;

    item.addEventListener("click", () => {
      if (state.filter === "practice") {
        state.selectedPracticeId = p.id;
        renderPracticesPanel();
        renderPracticeDetailPanel();
      } else {
        openPracticeRsvpModal(p, state.roster, rsvpMap);
      }
    });
    container.appendChild(item);
  });

  if (state.filter === "practice") {
    renderPracticeDetailPanel();
  }
}

function renderPracticeDetailPanel() {
  const panel = document.getElementById("practiceDetailPanel");
  if (!panel) return;
  const p = state.practices.find((x) => x.id === state.selectedPracticeId) || getNextUpcoming(state.practices);
  if (!p) return;
  renderPracticeDetailInto(panel, p);
}

function renderPracticeDetailInto(panel, p, { isOverallNext = false } = {}) {
  const now = new Date();
  const nextPractice = getNextUpcoming(state.practices);
  const isNext = isOverallNext || (nextPractice && p.id === nextPractice.id);
  const isPast = new Date(p.end) < now;

  const dateLong = fmtDate(p.start, { weekday: "short", month: "short", day: "numeric" }).toUpperCase();
  const timeText = p.timeLabel || fmtTime(p.start);
  const countdown = isPast ? "COMPLETED" : formatCountdown(p.start);
  const statusPill = isOverallNext
    ? "NEXT UP · PRACTICE"
    : isNext
      ? "NEXT PRACTICE"
      : isPast
        ? "PAST PRACTICE"
        : "UPCOMING PRACTICE";

  const rsvpMap = state.practiceRsvp[p.id] || {};
  const c = summarizeRsvp(state.roster, rsvpMap);
  const total = Math.max(1, state.roster.length);
  const tsUrl = "https://go.teamsnap.com/10827998/availability";

  const order = { in: 0, maybe: 1, none: 2, out: 3 };
  const label = { in: "IN", maybe: "MAYBE", out: "OUT", none: "NO REPLY" };
  const rows = [...state.roster]
    .map((pl) => ({ ...pl, status: rsvpMap[pl.id] || "none" }))
    .sort((a, b) => (order[a.status] ?? 2) - (order[b.status] ?? 2) || a.number - b.number);

  panel.innerHTML = `
    <div class="pdet-hero ${p.isAltLocation ? "is-alt" : ""}">
      <div class="pdet-hero__top">
        <span class="pdet-pill ${isNext ? "pdet-pill--gold" : ""}">${statusPill}</span>
        <span class="pdet-countdown">${countdown}</span>
      </div>
      <div class="pdet-hero__main">
        <h2 class="pdet-date">${dateLong}</h2>
        <span class="pdet-time">${escapeHTML(timeText)}</span>
      </div>
      <a href="${p.mapsUrl}" target="_blank" rel="noopener" class="pdet-loc-card">
        <span class="pdet-loc-card__text">
          <strong>${escapeHTML(p.location)}</strong>
          ${p.address ? `<span class="pdet-loc-card__addr">${escapeHTML(p.address)}</span>` : ""}
        </span>
        <span class="pdet-loc-card__dir" aria-hidden="true">Directions ↗</span>
      </a>
    </div>

    <a href="${tsUrl}" target="_blank" rel="noopener" class="pdet-cta">
      UPDATE RSVP ON TEAMSNAP ↗
    </a>

    <div class="pdet-rsvp">
      <div class="pdet-rsvp__head">
        <h3>ROSTER RSVP</h3>
        <div class="pdet-counts">
          <span class="rc-in"><strong>${c.in}</strong> IN</span>
          <span class="rc-out"><strong>${c.out}</strong> OUT</span>
          <span class="rc-none"><strong>${c.none}</strong> ?</span>
        </div>
      </div>
      <div class="pdet-bar" aria-hidden="true">
        <span class="pdet-bar__in" style="flex:${c.in} 0 0"></span>
        <span class="pdet-bar__out" style="flex:${c.out} 0 0"></span>
        <span class="pdet-bar__none" style="flex:${c.none || (c.in + c.out ? 0 : total)} 0 0"></span>
      </div>
      <ul class="pdet-roster">
        ${rows.map((r) => `
          <li class="pdet-row pdet-row--${r.status}">
            <span class="pdet-row__num">#${r.number}</span>
            <span class="pdet-row__name">${escapeHTML(publicName(r))}</span>
            <span class="pdet-row__pill">${label[r.status] || "NO REPLY"}</span>
          </li>`).join("")}
      </ul>
      ${renderVenueMap(p.location, p.mapsUrl)}
    </div>
  `;
  initVenueMap(panel);
}

function renderAllEventsPanel() {
  const container = document.getElementById("allEventsList");
  if (!container) return;
  container.innerHTML = "";

  const now = new Date();
  const nextOverall = getNextUpcoming(state.allEvents);
  const nextOverallKey = nextOverall ? eventKey(nextOverall) : null;
  if (!state.selectedEventKey && nextOverallKey) {
    state.selectedEventKey = nextOverallKey;
  }

  let lastMonthGroup = "";

  state.allEvents.forEach((ev) => {
    const key = eventKey(ev);
    const isTbc = Boolean(ev.isTbc || !ev.start);
    const isNext = key === nextOverallKey;
    const isPast = !isTbc && ev.end && new Date(ev.end) < now;
    const isSelected = state.selectedEventKey === key;

    const groupLabel = isTbc
      ? "DATE TBC"
      : fmtDate(ev.start, { month: "long", year: "numeric" }).toUpperCase();
    if (groupLabel !== lastMonthGroup) {
      lastMonthGroup = groupLabel;
      const divider = document.createElement("div");
      divider.className = "all-month-head";
      divider.textContent = groupLabel;
      container.appendChild(divider);
    }

    const row = document.createElement("button");
    row.type = "button";
    row.setAttribute("role", "listitem");

    const dayStr = isTbc ? "DATE" : fmtDate(ev.start, { weekday: "short" }).toUpperCase();
    const mdStr = isTbc
      ? (ev.dateLabel || "TBC")
      : fmtDate(ev.start, { month: "short", day: "2-digit" }).toUpperCase();

    if (ev.eventType === "game") {
      const opp = getOpponentMeta(ev.opponent);
      const timeStr = isTbc ? (ev.timeLabel || "TBC") : fmtTime(ev.start);
      const rsvpMap = state.gameRsvp[ev.id] || {};
      const c = summarizeRsvp(state.roster, rsvpMap);
      const typeBadge = ev.isScrimmage
        ? `<span class="ev-type ev-type--scrimmage">SCRIMMAGE</span>`
        : `<span class="ev-type ev-type--game">GAME</span>`;
      const rsvpHtml = c.responded
        ? `<span class="rsvp-mini">${c.in} IN</span>`
        : `<span class="rsvp-mini rsvp-mini--empty">RSVP</span>`;

      row.className = `ev-row ev-row--${ev.isScrimmage ? "scrimmage" : "game"} ${isNext ? "is-next" : ""} ${isPast ? "is-past" : ""} ${isSelected ? "is-selected" : ""}`;
      row.style.setProperty("--opp", opp.primary);
      row.innerHTML = `
        <div class="gi-date">
          <span>${dayStr}</span>
          <strong>${mdStr}</strong>
        </div>
        <div class="ev-row__icon" aria-hidden="true">${renderMascotSVG(opp)}</div>
        <div class="ev-row__body">
          <div class="ev-row__top">
            <span class="ev-row__title"><em class="gi-vs">vs.</em> ${escapeHTML(opp.school)}</span>
            ${typeBadge}
            ${isNext ? `<span class="gi-next">NEXT</span>` : ""}
          </div>
          <div class="ev-row__meta">
            <span>${escapeHTML(timeStr)}</span>
            <span aria-hidden="true">·</span>
            <span class="ev-row__loc">${escapeHTML(ev.location)}</span>
          </div>
        </div>
        <div class="ev-row__right">
          ${rsvpHtml}
          <span class="gi-chev" aria-hidden="true">›</span>
        </div>`;
    } else {
      const timeStr = ev.timeLabel || fmtTime(ev.start);
      const rsvpMap = state.practiceRsvp[ev.id] || {};
      const c = summarizeRsvp(state.roster, rsvpMap);
      const rsvpHtml = c.responded
        ? `<span class="rsvp-mini">${c.in} IN</span>`
        : `<span class="rsvp-mini rsvp-mini--empty">RSVP</span>`;

      row.className = `ev-row ev-row--practice ${ev.isAltLocation ? "is-alt" : ""} ${isNext ? "is-next" : ""} ${isPast ? "is-past" : ""} ${isSelected ? "is-selected" : ""}`;
      row.innerHTML = `
        <div class="gi-date">
          <span>${dayStr}</span>
          <strong>${mdStr}</strong>
        </div>
        <div class="ev-row__icon ev-row__icon--practice" aria-hidden="true">
          <img src="assets/wildcat-mascot.png" alt="">
        </div>
        <div class="ev-row__body">
          <div class="ev-row__top">
            <span class="ev-row__title">Practice</span>
            <span class="ev-type ev-type--practice">PRACTICE</span>
            ${isNext ? `<span class="gi-next">NEXT</span>` : ""}
          </div>
          <div class="ev-row__meta">
            <span>${escapeHTML(timeStr)}</span>
            <span aria-hidden="true">·</span>
            <span class="ev-row__loc ${ev.isAltLocation ? "is-alt-loc" : ""}">${ev.isAltLocation ? "★ " : ""}${escapeHTML(ev.shortLocation || ev.location)}</span>
          </div>
        </div>
        <div class="ev-row__right">
          ${rsvpHtml}
          <span class="gi-chev" aria-hidden="true">›</span>
        </div>`;
    }

    row.addEventListener("click", () => {
      state.selectedEventKey = key;
      renderAllEventsPanel();
      renderAllDetailPanel();
      const detailPanel = document.getElementById("allDetailPanel");
      if (detailPanel && detailPanel.getBoundingClientRect().top < 0) {
        detailPanel.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
    container.appendChild(row);
  });

  const playoffs = document.createElement("div");
  playoffs.className = "ev-row ev-row--playoffs";
  playoffs.setAttribute("role", "listitem");
  playoffs.innerHTML = `
    <div class="gi-date">
      <span>POSTSEASON</span>
      <strong>MAR TBD</strong>
    </div>
    <div class="ev-row__icon" aria-hidden="true">🏆</div>
    <div class="ev-row__body">
      <div class="ev-row__top">
        <span class="ev-row__title" style="color: var(--wildcat-gold);">PLAYOFFS</span>
      </div>
      <div class="ev-row__meta">
        <span>TBD</span>
        <span aria-hidden="true">·</span>
        <span class="ev-row__loc">Matchup &amp; Gym TBD</span>
      </div>
    </div>
    <div class="ev-row__right"></div>`;
  container.appendChild(playoffs);

  if (state.filter === "all") {
    renderAllDetailPanel();
  }
}

function renderAllDetailPanel() {
  const panel = document.getElementById("allDetailPanel");
  if (!panel) return;
  const nextOverall = getNextUpcoming(state.allEvents);
  const selected = state.allEvents.find((ev) => eventKey(ev) === state.selectedEventKey) || nextOverall;
  if (!selected) return;

  state.selectedEventKey = eventKey(selected);
  const isOverallNext = Boolean(nextOverall && eventKey(selected) === eventKey(nextOverall));

  panel.classList.toggle("sched-panel--game-detail", selected.eventType === "game");
  panel.classList.toggle("sched-panel--practice-detail", selected.eventType === "practice");

  if (selected.eventType === "game") {
    renderGameDetailInto(panel, selected, { isOverallNext });
  } else {
    renderPracticeDetailInto(panel, selected, { isOverallNext });
  }
}

function renderCalendar() {
  const tabsEl = document.getElementById("calendarMonthTabs");
  tabsEl.innerHTML = "";

  CALENDAR_MONTHS.forEach((m, idx) => {
    const monthGames = state.games.filter((g) => {
      if (g.isTbc || !g.start) return false;
      const k = getChicagoDateKey(g.start);
      return k.startsWith(`${m.year}-${String(m.month + 1).padStart(2, "0")}`);
    }).length;
    const badge = m.month === 2 ? `${monthGames}G + 🏆` : monthGames ? `${monthGames}G` : "2P";

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `cal-month-btn ${idx === state.calMonthIndex ? "is-active" : ""}`;
    btn.innerHTML = `<span>${m.label}</span><small>${badge}</small>`;
    btn.addEventListener("click", () => {
      state.calMonthIndex = idx;
      state.selectedCalDateKey = null;
      document.getElementById("calendarDayDetail").classList.add("is-hidden");
      renderCalendar();
    });
    tabsEl.appendChild(btn);
  });

  const { year, month } = CALENDAR_MONTHS[state.calMonthIndex];
  const grid = document.getElementById("calendarDaysGrid");
  grid.innerHTML = "";

  const eventsByDate = new Map();
  state.allEvents.forEach((ev) => {
    if (ev.isTbc || !ev.start) return;
    if (state.filter !== "all" && ev.eventType !== state.filter) return;
    const key = getChicagoDateKey(ev.start);
    if (!eventsByDate.has(key)) eventsByDate.set(key, []);
    eventsByDate.get(key).push(ev);
  });

  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  for (let i = 0; i < firstDay; i++) {
    const empty = document.createElement("div");
    empty.className = "cal-cell cal-cell--empty";
    grid.appendChild(empty);
  }

  const isMobileCal = matchMedia("(max-width: 760px)").matches;
  const monthEventKeys = [];

  for (let d = 1; d <= daysInMonth; d++) {
    const dateKey = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const dayEvents = eventsByDate.get(dateKey) || [];
    if (dayEvents.length) monthEventKeys.push({ dateKey, dayEvents });
  }

  // On mobile, auto-select the next upcoming event in this month so the agenda card is immediately populated
  if (isMobileCal && !state.selectedCalDateKey && monthEventKeys.length) {
    const now = new Date();
    const upcomingInMonth = monthEventKeys.find((item) => item.dayEvents.some((e) => new Date(e.end) > now));
    state.selectedCalDateKey = (upcomingInMonth || monthEventKeys[0]).dateKey;
  }

  for (let d = 1; d <= daysInMonth; d++) {
    const dateKey = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const dayEvents = eventsByDate.get(dateKey) || [];
    const game = dayEvents.find((e) => e.eventType === "game");
    const practice = dayEvents.find((e) => e.eventType === "practice");
    const cell = document.createElement("div");
    cell.className = `cal-cell ${dayEvents.length ? "cal-cell--interactive" : ""} ${game ? "cal-cell--has-game" : ""} ${practice ? "cal-cell--has-practice" : ""} ${practice?.isAltLocation ? "cal-cell--alt-practice" : ""} ${state.selectedCalDateKey === dateKey ? "is-selected" : ""}`;

    let opp = null;
    if (game) {
      opp = getOpponentMeta(game.opponent);
      cell.style.setProperty("--opp", opp.primary);
      cell.style.setProperty("--opp-accent", opp.accent);
    }

    let inner = `<div class="cal-cell__head"><span class="cal-cell__num">${d}</span>`;
    if (opp) {
      inner += `<div class="cal-cell__mascot" aria-hidden="true">${renderMascotSVG(opp)}</div>`;
    }
    inner += `</div>`;

    if (game && opp) {
      const tag = game.isScrimmage ? "SCRIMMAGE" : `(${teamRecord(opp.school)})`;
      inner += `<div class="cal-event-game">vs. ${escapeHTML(opp.school)}<em>${escapeHTML(tag)}</em><span>${fmtTime(game.start)} · @ ${escapeHTML(game.location)}</span></div>`;
    }
    if (practice) {
      const pLoc = practice.calLocation || practice.shortLocation;
      inner += `<div class="cal-event-practice">🏀 Practice · ${escapeHTML(practice.shortTime)}${pLoc ? ` · ${escapeHTML(pLoc)}` : ""}</div>`;
    }

    // Compact iOS dot indicator for mobile practice days (hidden on desktop)
    if (practice && !game) {
      inner += `<span class="cal-mobile-dot ${practice.isAltLocation ? "cal-mobile-dot--gold" : ""}" aria-hidden="true"></span>`;
    }

    cell.innerHTML = inner;

    if (dayEvents.length) {
      cell.addEventListener("click", () => {
        if (game && !matchMedia("(max-width: 760px)").matches) {
          location.href = `game.html?id=${game.id}`;
          return;
        }
        state.selectedCalDateKey = dateKey;
        renderCalendar();
        showCalendarDetail(dayEvents);
      });
    }
    grid.appendChild(cell);
  }

  // Render selected day agenda card (always shown on mobile when a day is selected) or March Playoffs banner
  const detail = document.getElementById("calendarDayDetail");
  if (state.selectedCalDateKey && eventsByDate.has(state.selectedCalDateKey)) {
    showCalendarDetail(eventsByDate.get(state.selectedCalDateKey), month === 2 && state.filter !== "practice");
  } else if (month === 2 && state.filter !== "practice") {
    detail.classList.remove("is-hidden");
    detail.innerHTML = `
      <div class="cal-playoff-banner" style="inline-size:100%;">
        <span>🏆 POSTSEASON · MARCH TBD — PLAYOFFS</span>
        <span>MATCHUP, TIME &amp; GYM TBD</span>
      </div>`;
  } else {
    detail.classList.add("is-hidden");
  }
}

function showCalendarDetail(dayEvents, includePlayoffs = false) {
  const detail = document.getElementById("calendarDayDetail");
  detail.classList.remove("is-hidden");

  const cardsHtml = dayEvents
    .map((ev, idx) => {
      const dateStr = fmtDate(ev.start, { weekday: "short", month: "short", day: "numeric" });
      if (ev.eventType === "game") {
        const opp = getOpponentMeta(ev.opponent);
        const tag = ev.isScrimmage ? "SCRIMMAGE" : `(${teamRecord(opp.school)})`;
        const gRsvp = summarizeRsvp(state.roster, state.gameRsvp[ev.id] || {});
        return `
          <div class="cal-agenda-card cal-agenda-card--game" style="--opp:${opp.primary}">
            <div class="cal-agenda__top">
              <div class="cal-agenda__mascot" aria-hidden="true">${renderMascotSVG(opp)}</div>
              <div class="cal-agenda__info">
                <div class="cal-agenda__title">vs. ${escapeHTML(opp.school)} <em>${escapeHTML(tag)}</em></div>
                <div class="cal-agenda__meta">${dateStr} · <strong>${fmtTime(ev.start)}</strong></div>
                <a class="cal-agenda__loc" href="${ev.mapsUrl}" target="_blank" rel="noopener">${escapeHTML(ev.location)} ↗</a>
              </div>
            </div>
            <div class="cal-agenda__actions">
              <a href="game.html?id=${ev.id}" class="cal-agenda__btn">GAME DAY &amp; RSVP (${gRsvp.in} IN) ›</a>
            </div>
          </div>`;
      }

      const timeStr = ev.timeLabel || fmtTime(ev.start);
      const rsvpMap = state.practiceRsvp[ev.id] || {};
      const c = summarizeRsvp(state.roster, rsvpMap);
      return `
        <div class="cal-agenda-card cal-agenda-card--practice ${ev.isAltLocation ? "is-alt" : ""}">
          <div class="cal-agenda__top">
            <div class="cal-agenda__icon" aria-hidden="true">🏀</div>
            <div class="cal-agenda__info">
              <div class="cal-agenda__title">PRACTICE</div>
              <div class="cal-agenda__meta">${dateStr} · <strong>${escapeHTML(timeStr)}</strong></div>
              <a class="cal-agenda__loc" href="${ev.mapsUrl}" target="_blank" rel="noopener">${ev.isAltLocation ? "★ " : ""}${escapeHTML(ev.location)} ↗</a>
            </div>
          </div>
          <div class="cal-agenda__actions">
            <button type="button" class="cal-agenda__btn cal-agenda__btn--practice" data-cal-rsvp="${idx}">AVAILABILITY (${c.in} IN) ›</button>
          </div>
        </div>`;
    })
    .join("");

  const playoffHtml = includePlayoffs
    ? `<div class="cal-playoff-banner" style="inline-size:100%;">
         <span>🏆 POSTSEASON · MARCH TBD — PLAYOFFS</span>
         <span>TBD</span>
       </div>`
    : "";

  detail.innerHTML = `<div class="cal-agenda-stack">${cardsHtml}${playoffHtml}</div>`;
  detail.querySelectorAll("[data-cal-rsvp]").forEach((btn) => {
    const ev = dayEvents[Number(btn.dataset.calRsvp)];
    btn.addEventListener("click", () => {
      openPracticeRsvpModal(ev, state.roster, state.practiceRsvp[ev.id] || {});
    });
  });
}

function bindControls() {
  const btnGames = document.getElementById("btnFilterGames");
  const btnPractices = document.getElementById("btnFilterPractices");
  const btnClear = document.getElementById("btnClearFilter");
  const deck = document.getElementById("scheduleListView");
  const allDetailPanel = document.getElementById("allDetailPanel");
  const allEventsPanel = document.getElementById("allEventsPanel");
  const gamesPanel = document.getElementById("gamesPanel");
  const gameDetailPanel = document.getElementById("gameDetailPanel");
  const practicesPanel = document.getElementById("practicesPanel");
  const practiceDetailPanel = document.getElementById("practiceDetailPanel");

  function setFilter(next) {
    state.filter = state.filter === next ? "all" : next;
    btnGames.setAttribute("aria-pressed", String(state.filter === "game"));
    btnPractices.setAttribute("aria-pressed", String(state.filter === "practice"));
    btnClear.classList.toggle("is-inactive", state.filter === "all");

    deck.dataset.filterState = state.filter;
    allDetailPanel?.classList.toggle("is-hidden", state.filter !== "all");
    allEventsPanel?.classList.toggle("is-hidden", state.filter !== "all");
    gamesPanel.classList.toggle("is-hidden", state.filter !== "game");
    gameDetailPanel?.classList.toggle("is-hidden", state.filter !== "game");
    practicesPanel.classList.toggle("is-hidden", state.filter !== "practice");
    practiceDetailPanel?.classList.toggle("is-hidden", state.filter !== "practice");

    state.selectedCalDateKey = null;
    updateHeaderCount();
    if (state.filter === "all") renderAllEventsPanel();
    renderGamesPanel();
    renderPracticesPanel();
    renderCalendar();
  }

  btnGames.addEventListener("click", () => setFilter("game"));
  btnPractices.addEventListener("click", () => setFilter("practice"));
  const urlFilter = new URLSearchParams(location.search).get("filter");
  if (urlFilter === "game" || urlFilter === "practice") {
    setFilter(urlFilter);
  }
  const clear = () => state.filter !== "all" && setFilter("all");
  btnClear.addEventListener("click", clear);
  btnClear.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      clear();
    }
  });

  const calView = document.getElementById("scheduleCalendarView");
  document.querySelectorAll("[data-view]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.view = btn.dataset.view;
      document.querySelectorAll("[data-view]").forEach((b) => {
        const active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-selected", String(active));
      });
      deck.classList.toggle("is-hidden", state.view !== "list");
      calView.classList.toggle("is-hidden", state.view !== "calendar");
    });
  });
}
