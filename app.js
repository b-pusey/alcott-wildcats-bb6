// ============================================================================
// ALCOTT WILDCATS — 2026–27 SCHEDULE HOLDING PAGE
// ============================================================================

const TIMEZONE = "America/Chicago";

// Inline fallback matches data/schedule.json so the page works over file:// or HTTP
const FALLBACK_SCHEDULE = {
  team: "Alcott Wildcats",
  season: "2026–27",
  division: "NBL · 6th Grade Boys",
  practices: [
    {
      day: "Tuesdays",
      byDay: "TU",
      time: "4:15 PM",
      durationMinutes: 75,
      location: "Alcott Elementary Gym",
      address: "2625 N Orchard St, Chicago, IL 60614",
      mapsUrl: "https://www.google.com/maps/search/?api=1&query=Alcott+Elementary+School+2625+N+Orchard+St+Chicago+IL"
    },
    {
      day: "Fridays",
      byDay: "FR",
      time: "3:00 PM",
      durationMinutes: 75,
      location: "Alcott Elementary Gym",
      address: "2625 N Orchard St, Chicago, IL 60614",
      mapsUrl: "https://www.google.com/maps/search/?api=1&query=Alcott+Elementary+School+2625+N+Orchard+St+Chicago+IL"
    }
  ],
  games: [
    {
      id: "377393943",
      start: "2027-01-06T23:00:00Z",
      arrival: "2027-01-06T22:45:00Z",
      end: "2027-01-07T00:00:00Z",
      homeAway: "Away",
      opponent: "Hawthorne",
      divisionCode: "NBL · B6B",
      location: "Kilbourn Park",
      mapsUrl: "https://www.google.com/maps/search/?api=1&query=Kilbourn+Park+Chicago+IL",
      canceled: false,
      scoreFor: null,
      scoreAgainst: null
    },
    {
      id: "377394222",
      start: "2027-01-17T19:30:00Z",
      arrival: "2027-01-17T19:15:00Z",
      end: "2027-01-17T20:30:00Z",
      homeAway: "Away",
      opponent: "Hamilton",
      divisionCode: "NBL · B6B",
      location: "Welles Park",
      mapsUrl: "https://www.google.com/maps/search/?api=1&query=Welles+Park+Chicago+IL",
      canceled: false,
      scoreFor: null,
      scoreAgainst: null
    },
    {
      id: "377394375",
      start: "2027-01-24T19:30:00Z",
      arrival: "2027-01-24T19:15:00Z",
      end: "2027-01-24T20:30:00Z",
      homeAway: "Home",
      opponent: "Sacred Heart",
      divisionCode: "NBL · B6B",
      location: "Welles Park",
      mapsUrl: "https://www.google.com/maps/search/?api=1&query=Welles+Park+Chicago+IL",
      canceled: false,
      scoreFor: null,
      scoreAgainst: null
    },
    {
      id: "377394514",
      start: "2027-01-30T20:00:00Z",
      arrival: "2027-01-30T19:45:00Z",
      end: "2027-01-30T21:00:00Z",
      homeAway: "Home",
      opponent: "NPES",
      divisionCode: "NBL · B6B",
      location: "Gill Park",
      mapsUrl: "https://www.google.com/maps/search/?api=1&query=Gill+Park+Chicago+IL",
      canceled: false,
      scoreFor: null,
      scoreAgainst: null
    },
    {
      id: "377394573",
      start: "2027-02-03T00:30:00Z",
      arrival: "2027-02-03T00:15:00Z",
      end: "2027-02-03T01:30:00Z",
      homeAway: "Away",
      opponent: "RPMS",
      divisionCode: "NBL · B6B",
      location: "RPMS",
      mapsUrl: "https://www.google.com/maps/search/?api=1&query=Rogers+Park+Montessori+School+Chicago+IL",
      canceled: false,
      scoreFor: null,
      scoreAgainst: null
    },
    {
      id: "377394742",
      start: "2027-02-11T00:00:00Z",
      arrival: "2027-02-10T23:45:00Z",
      end: "2027-02-11T01:00:00Z",
      homeAway: "Home",
      opponent: "Coonley",
      divisionCode: "NBL · B6B",
      location: "Kilbourn Park",
      mapsUrl: "https://www.google.com/maps/search/?api=1&query=Kilbourn+Park+Chicago+IL",
      canceled: false,
      scoreFor: null,
      scoreAgainst: null
    },
    {
      id: "377394840",
      start: "2027-02-13T21:15:00Z",
      arrival: "2027-02-13T21:00:00Z",
      end: "2027-02-13T22:15:00Z",
      homeAway: "Home",
      opponent: "Hawthorne",
      divisionCode: "NBL · B6B",
      location: "Chase Park",
      mapsUrl: "https://www.google.com/maps/search/?api=1&query=Chase+Park+Chicago+IL",
      canceled: false,
      scoreFor: null,
      scoreAgainst: null
    },
    {
      id: "377394993",
      start: "2027-02-23T00:00:00Z",
      arrival: "2027-02-22T23:45:00Z",
      end: "2027-02-23T01:00:00Z",
      homeAway: "Away",
      opponent: "Daystar Academy",
      divisionCode: "NBL · B6B",
      location: "Chase Park",
      mapsUrl: "https://www.google.com/maps/search/?api=1&query=Chase+Park+Chicago+IL",
      canceled: false,
      scoreFor: null,
      scoreAgainst: null
    },
    {
      id: "377395126",
      start: "2027-02-27T21:15:00Z",
      arrival: "2027-02-27T21:00:00Z",
      end: "2027-02-27T22:15:00Z",
      homeAway: "Away",
      opponent: "Burley",
      divisionCode: "NBL · B6B",
      location: "Chase Park",
      mapsUrl: "https://www.google.com/maps/search/?api=1&query=Chase+Park+Chicago+IL",
      canceled: false,
      scoreFor: null,
      scoreAgainst: null
    },
    {
      id: "377395141",
      start: "2027-03-02T00:00:00Z",
      arrival: "2027-03-01T23:45:00Z",
      end: "2027-03-02T01:00:00Z",
      homeAway: "Home",
      opponent: "Waters",
      divisionCode: "NBL · B6B",
      location: "Chase Park",
      mapsUrl: "https://www.google.com/maps/search/?api=1&query=Chase+Park+Chicago+IL",
      canceled: false,
      scoreFor: null,
      scoreAgainst: null
    }
  ]
};

const state = {
  schedule: FALLBACK_SCHEDULE,
  filter: "all",
  view: "list",
  calMonthIndex: 0, // 0 = Jan 2027, 1 = Feb 2027, 2 = Mar 2027
  selectedCalDateKey: null
};

const CALENDAR_MONTHS = [
  { year: 2027, month: 0, label: "January 2027" },
  { year: 2027, month: 1, label: "February 2027" },
  { year: 2027, month: 2, label: "March 2027" }
];

// ============================================================================
// DATE FORMATTING HELPERS (CHICAGO CENTRAL TIME)
// ============================================================================
function fmtDate(iso, options) {
  return new Intl.DateTimeFormat("en-US", { timeZone: TIMEZONE, ...options }).format(new Date(iso));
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
  const now = new Date();
  const target = new Date(iso);
  const diffMs = target - now;
  if (diffMs <= 0) return "GAME DAY";
  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diffMs / (1000 * 60 * 60)) % 24);
  if (days === 0) return `IN ${hours} HR${hours === 1 ? "" : "S"}`;
  if (days === 1) return "TOMORROW";
  return `IN ${days} DAYS`;
}

// ============================================================================
// INIT
// ============================================================================
document.addEventListener("DOMContentLoaded", async () => {
  try {
    const res = await fetch("data/schedule.json");
    if (res.ok) {
      state.schedule = await res.json();
    }
  } catch {
    // Use FALLBACK_SCHEDULE when opened directly from disk
  }

  updateCounts();
  renderUpcomingGame();
  renderScheduleList();
  renderCalendar();
  bindControls();
});

function getNextUpcomingGame() {
  const now = new Date();
  const activeGames = state.schedule.games
    .filter((g) => !g.canceled)
    .sort((a, b) => new Date(a.start) - new Date(b.start));
  return activeGames.find((g) => new Date(g.end) > now) || activeGames[0];
}

function updateCounts() {
  const games = state.schedule.games;
  document.getElementById("countAll").textContent = games.length;
  document.getElementById("countHome").textContent = games.filter((g) => g.homeAway === "Home").length;
  document.getElementById("countAway").textContent = games.filter((g) => g.homeAway === "Away").length;
}

// ============================================================================
// UPCOMING GAME SPOTLIGHT
// ============================================================================
function renderUpcomingGame() {
  const next = getNextUpcomingGame();
  if (!next) return;

  const isHome = next.homeAway === "Home";
  document.getElementById("nextGameCountdown").textContent = formatCountdown(next.start);

  const tagsEl = document.getElementById("nextGameTags");
  tagsEl.innerHTML = `
    <span class="tag ${isHome ? "tag--home" : "tag--away"}">${next.homeAway.toUpperCase()}</span>
    <span class="tag tag--league">${next.divisionCode}</span>
  `;

  document.getElementById("nextGameHeading").innerHTML = `
    ALCOTT <span class="vs-word">${isHome ? "VS." : "AT"}</span> <span class="opp-name">${next.opponent}</span>
  `;

  document.getElementById("nextGameDate").textContent = fmtDate(next.start, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric"
  });

  document.getElementById("nextGameTime").textContent = fmtDate(next.start, {
    hour: "numeric",
    minute: "2-digit"
  });

  document.getElementById("nextGameArrival").textContent = `Arrive ${fmtDate(next.arrival, {
    hour: "numeric",
    minute: "2-digit"
  })}`;

  document.getElementById("nextGameLocation").textContent = next.location;
  document.getElementById("nextGameLocationLink").href = next.mapsUrl;
  document.getElementById("btnNextGameDirections").href = next.mapsUrl;

  document.getElementById("btnAddNextGameIcs").onclick = () => {
    downloadIcs([next], `Alcott-vs-${next.opponent.replace(/\s+/g, "-")}.ics`, false);
  };
}

// ============================================================================
// EDITORIAL LIST VIEW
// ============================================================================
function renderScheduleList() {
  const container = document.getElementById("scheduleListView");
  container.innerHTML = "";

  const now = new Date();
  const nextGame = getNextUpcomingGame();
  const filtered = state.schedule.games
    .filter((g) => state.filter === "all" || g.homeAway === state.filter)
    .sort((a, b) => new Date(a.start) - new Date(b.start));

  let currentMonth = "";

  filtered.forEach((game) => {
    const monthLabel = fmtDate(game.start, { month: "long", year: "numeric" });
    if (monthLabel !== currentMonth) {
      currentMonth = monthLabel;
      const divider = document.createElement("div");
      divider.className = "month-divider";
      divider.textContent = monthLabel;
      container.appendChild(divider);
    }

    const isNext = nextGame && game.id === nextGame.id;
    const isPast = new Date(game.end) < now;
    const isHome = game.homeAway === "Home";

    const row = document.createElement("div");
    row.className = `game-row ${isNext ? "is-next" : ""} ${isPast ? "is-past" : ""}`;
    row.setAttribute("role", "listitem");

    const dayStr = fmtDate(game.start, { weekday: "short" }).toUpperCase();
    const mdStr = fmtDate(game.start, { month: "short", day: "2-digit" }).toUpperCase();
    const timeStr = fmtDate(game.start, { hour: "numeric", minute: "2-digit" });
    const arriveStr = fmtDate(game.arrival, { hour: "numeric", minute: "2-digit" });

    row.innerHTML = `
      <div class="game-row__date">
        <span class="game-row__day">${dayStr}</span>
        <span class="game-row__md">${mdStr}</span>
      </div>

      <div class="game-row__matchup">
        <div class="game-row__opp-line">
          <span class="game-row__prefix">${isHome ? "vs." : "at"}</span>
          <span class="game-row__opp">${game.opponent}</span>
        </div>
        <div class="game-row__meta-tags">
          <span class="${isHome ? "ha-text--home" : "ha-text--away"}">${game.homeAway.toUpperCase()}</span>
          <span>·</span>
          <span>${game.divisionCode}</span>
          ${isNext ? `<span class="next-pill-inline">· NEXT UP</span>` : ""}
        </div>
      </div>

      <div class="game-row__time">
        <span class="game-row__tipoff">${timeStr}</span>
        <span class="game-row__arrive">Arrive ${arriveStr}</span>
      </div>

      <div class="game-row__loc">
        <a href="${game.mapsUrl}" target="_blank" rel="noopener">
          <span>${game.location}</span>
          <span aria-hidden="true">↗</span>
        </a>
      </div>

      <div class="game-row__actions">
        <button type="button" class="row-ics-btn" title="Add game to calendar">+ Cal</button>
      </div>
    `;

    row.querySelector(".row-ics-btn").addEventListener("click", () => {
      downloadIcs([game], `Alcott-${game.opponent.replace(/\s+/g, "-")}.ics`, false);
    });

    container.appendChild(row);
  });
}

// ============================================================================
// MINIMALISTIC CALENDAR VIEW
// ============================================================================
function renderCalendar() {
  const tabsEl = document.getElementById("calendarMonthTabs");
  tabsEl.innerHTML = "";

  CALENDAR_MONTHS.forEach((m, idx) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `cal-month-btn ${idx === state.calMonthIndex ? "is-active" : ""}`;
    btn.textContent = m.label;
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

  const gamesByDate = new Map();
  state.schedule.games.forEach((g) => {
    if (state.filter !== "all" && g.homeAway !== state.filter) return;
    const key = getChicagoDateKey(g.start);
    gamesByDate.set(key, g);
  });

  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  for (let i = 0; i < firstDay; i++) {
    const empty = document.createElement("div");
    empty.className = "cal-cell";
    grid.appendChild(empty);
  }

  for (let d = 1; d <= daysInMonth; d++) {
    const dateKey = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const dow = new Date(year, month, d).getDay();
    const game = gamesByDate.get(dateKey);
    const isPractice = dow === 2 || dow === 5; // Tuesday or Friday

    const cell = document.createElement("div");
    cell.className = `cal-cell ${game || isPractice ? "cal-cell--interactive" : ""} ${game ? "cal-cell--has-game" : ""} ${state.selectedCalDateKey === dateKey ? "is-selected" : ""}`;

    let inner = `<span class="cal-cell__num">${d}</span>`;
    if (game) {
      const isHome = game.homeAway === "Home";
      inner += `<span class="cal-cell__tag ${isHome ? "cal-cell__tag--home" : ""}">${isHome ? "vs" : "@"} ${game.opponent}</span>`;
    } else if (isPractice) {
      inner += `<span class="cal-cell__practice" title="Practice"></span>`;
    }
    cell.innerHTML = inner;

    if (game || isPractice) {
      cell.addEventListener("click", () => {
        state.selectedCalDateKey = dateKey;
        renderCalendar();
        showCalendarDetail(dateKey, game, dow);
      });
    }

    grid.appendChild(cell);
  }
}

function showCalendarDetail(dateKey, game, dow) {
  const detail = document.getElementById("calendarDayDetail");
  detail.classList.remove("is-hidden");

  if (game) {
    const timeStr = fmtDate(game.start, { hour: "numeric", minute: "2-digit" });
    const arriveStr = fmtDate(game.arrival, { hour: "numeric", minute: "2-digit" });
    const dateStr = fmtDate(game.start, { weekday: "long", month: "long", day: "numeric" });
    detail.innerHTML = `
      <div>
        <h3>${game.homeAway === "Home" ? "VS." : "AT"} ${game.opponent}</h3>
        <p>${dateStr} · ${timeStr} (Arrive ${arriveStr}) · ${game.location}</p>
      </div>
      <div style="display:flex; gap:0.75rem; align-items:center;">
        <a href="${game.mapsUrl}" target="_blank" rel="noopener" class="text-link-btn">Directions ↗</a>
        <button type="button" class="action-btn action-btn--primary" id="calDetailIcsBtn" style="padding: 0.45rem 0.95rem; font-size: 0.78rem;">+ Add to Calendar</button>
      </div>
    `;
    document.getElementById("calDetailIcsBtn").addEventListener("click", () => {
      downloadIcs([game], `Alcott-${game.opponent.replace(/\s+/g, "-")}.ics`, false);
    });
  } else {
    const isTue = dow === 2;
    detail.innerHTML = `
      <div>
        <h3>WILDCATS PRACTICE</h3>
        <p>${isTue ? "Tuesday · 4:15 PM" : "Friday · 3:00 PM"} · Alcott Elementary Gym (2625 N Orchard St)</p>
      </div>
      <a href="https://www.google.com/maps/search/?api=1&query=Alcott+Elementary+School+2625+N+Orchard+St+Chicago+IL" target="_blank" rel="noopener" class="text-link-btn">Directions ↗</a>
    `;
  }
}

// ============================================================================
// CONTROLS & .ICS CALENDAR GENERATOR
// ============================================================================
function bindControls() {
  // Filter tabs (All / Home / Away)
  document.querySelectorAll("[data-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.filter = btn.dataset.filter;
      document.querySelectorAll("[data-filter]").forEach((b) => {
        const active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-selected", String(active));
      });
      renderScheduleList();
      renderCalendar();
    });
  });

  // View toggle (List / Calendar)
  const listView = document.getElementById("scheduleListView");
  const calView = document.getElementById("scheduleCalendarView");
  document.querySelectorAll("[data-view]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.view = btn.dataset.view;
      document.querySelectorAll("[data-view]").forEach((b) => {
        const active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-selected", String(active));
      });
      listView.classList.toggle("is-hidden", state.view !== "list");
      calView.classList.toggle("is-hidden", state.view !== "calendar");
    });
  });

  // Full season .ics export
  document.getElementById("btnExportFullSeasonIcs").addEventListener("click", () => {
    downloadIcs(state.schedule.games, "Alcott-Wildcats-BB6-2026-27-Schedule.ics", true);
  });
}

function toIcsUtc(iso) {
  return new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function downloadIcs(games, filename, includePractices) {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Alcott Wildcats BB6//2026-27 Schedule//EN",
    "CALSCALE:GREGORIAN"
  ];

  games.forEach((g) => {
    const prefix = g.homeAway === "Home" ? "vs." : "at";
    const arriveStr = fmtDate(g.arrival, { hour: "numeric", minute: "2-digit" });
    lines.push(
      "BEGIN:VEVENT",
      `UID:alcott-bb6-${g.id}@alcottwildcats`,
      `DTSTART:${toIcsUtc(g.start)}`,
      `DTEND:${toIcsUtc(g.end)}`,
      `SUMMARY:Alcott Wildcats ${prefix} ${g.opponent} (${g.homeAway})`,
      `LOCATION:${g.location}, Chicago, IL`,
      `DESCRIPTION:${g.divisionCode} Game. Arrive by ${arriveStr}.`,
      "END:VEVENT"
    );
  });

  if (includePractices) {
    lines.push(
      "BEGIN:VEVENT",
      "UID:alcott-bb6-practice-tue@alcottwildcats",
      "DTSTART;TZID=America/Chicago:20270105T161500",
      "DTEND;TZID=America/Chicago:20270105T173000",
      "RRULE:FREQ=WEEKLY;BYDAY=TU;COUNT=10",
      "SUMMARY:Alcott Wildcats Practice",
      "LOCATION:Alcott Elementary Gym, 2625 N Orchard St, Chicago, IL 60614",
      "END:VEVENT",
      "BEGIN:VEVENT",
      "UID:alcott-bb6-practice-fri@alcottwildcats",
      "DTSTART;TZID=America/Chicago:20270108T150000",
      "DTEND;TZID=America/Chicago:20270108T161500",
      "RRULE:FREQ=WEEKLY;BYDAY=FR;COUNT=10",
      "SUMMARY:Alcott Wildcats Practice",
      "LOCATION:Alcott Elementary Gym, 2625 N Orchard St, Chicago, IL 60614",
      "END:VEVENT"
    );
  }

  lines.push("END:VCALENDAR");

  const blob = new Blob([lines.join("\r\n")], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
