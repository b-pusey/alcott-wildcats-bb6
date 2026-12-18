// ============================================================================
// ALCOTT WILDCATS — 2026–27 SCHEDULE HOLDING PAGE
// ============================================================================

const TIMEZONE = "America/Chicago";
const ALCOTT_GYM_MAPS =
  "https://www.google.com/maps/search/?api=1&query=Alcott+Elementary+School+2625+N+Orchard+St+Chicago+IL";

// Inline fallback matches data/schedule.json so the page works over file:// or HTTP
const FALLBACK_SCHEDULE = {
  team: "Alcott Wildcats",
  season: "2026–27",
  games: [
    {
      id: "scrimmage-2026-12-19",
      isScrimmage: true,
      start: "2026-12-19T16:30:00Z",
      arrival: "2026-12-19T16:15:00Z",
      end: "2026-12-19T17:30:00Z",
      opponent: "Oscar Mayer Bulldogs (Scrimmage)",
      location: "Oscar Mayer (Belden & Racine) · Entrance: Door 5",
      mapsUrl: "https://www.google.com/maps/search/?api=1&query=Oscar+Mayer+Magnet+School+2250+N+Clifton+Ave+Chicago+IL",
      canceled: false
    },
    {
      id: "377393943",
      start: "2027-01-06T23:00:00Z",
      arrival: "2027-01-06T22:45:00Z",
      end: "2027-01-07T00:00:00Z",
      opponent: "Hawthorne",
      location: "Kilbourn Park",
      mapsUrl: "https://www.google.com/maps/search/?api=1&query=Kilbourn+Park+Chicago+IL",
      canceled: false
    },
    {
      id: "377394222",
      start: "2027-01-17T19:30:00Z",
      arrival: "2027-01-17T19:15:00Z",
      end: "2027-01-17T20:30:00Z",
      opponent: "Hamilton",
      location: "Welles Park",
      mapsUrl: "https://www.google.com/maps/search/?api=1&query=Welles+Park+Chicago+IL",
      canceled: false
    },
    {
      id: "377394375",
      start: "2027-01-24T19:30:00Z",
      arrival: "2027-01-24T19:15:00Z",
      end: "2027-01-24T20:30:00Z",
      opponent: "Sacred Heart",
      location: "Welles Park",
      mapsUrl: "https://www.google.com/maps/search/?api=1&query=Welles+Park+Chicago+IL",
      canceled: false
    },
    {
      id: "377394514",
      start: "2027-01-30T20:00:00Z",
      arrival: "2027-01-30T19:45:00Z",
      end: "2027-01-30T21:00:00Z",
      opponent: "NPES",
      location: "Gill Park",
      mapsUrl: "https://www.google.com/maps/search/?api=1&query=Gill+Park+Chicago+IL",
      canceled: false
    },
    {
      id: "377394573",
      start: "2027-02-03T00:30:00Z",
      arrival: "2027-02-03T00:15:00Z",
      end: "2027-02-03T01:30:00Z",
      opponent: "RPMS",
      location: "RPMS",
      mapsUrl: "https://www.google.com/maps/search/?api=1&query=Rogers+Park+Montessori+School+Chicago+IL",
      canceled: false
    },
    {
      id: "377394742",
      start: "2027-02-11T00:00:00Z",
      arrival: "2027-02-10T23:45:00Z",
      end: "2027-02-11T01:00:00Z",
      opponent: "Coonley",
      location: "Kilbourn Park",
      mapsUrl: "https://www.google.com/maps/search/?api=1&query=Kilbourn+Park+Chicago+IL",
      canceled: false
    },
    {
      id: "377394840",
      start: "2027-02-13T21:15:00Z",
      arrival: "2027-02-13T21:00:00Z",
      end: "2027-02-13T22:15:00Z",
      opponent: "Hawthorne",
      location: "Chase Park",
      mapsUrl: "https://www.google.com/maps/search/?api=1&query=Chase+Park+Chicago+IL",
      canceled: false
    },
    {
      id: "377394993",
      start: "2027-02-23T00:00:00Z",
      arrival: "2027-02-22T23:45:00Z",
      end: "2027-02-23T01:00:00Z",
      opponent: "Daystar Academy",
      location: "Chase Park",
      mapsUrl: "https://www.google.com/maps/search/?api=1&query=Chase+Park+Chicago+IL",
      canceled: false
    },
    {
      id: "377395126",
      start: "2027-02-27T21:15:00Z",
      arrival: "2027-02-27T21:00:00Z",
      end: "2027-02-27T22:15:00Z",
      opponent: "Burley",
      location: "Chase Park",
      mapsUrl: "https://www.google.com/maps/search/?api=1&query=Chase+Park+Chicago+IL",
      canceled: false
    },
    {
      id: "377395141",
      start: "2027-03-02T00:00:00Z",
      arrival: "2027-03-01T23:45:00Z",
      end: "2027-03-02T01:00:00Z",
      opponent: "Waters",
      location: "Chase Park",
      mapsUrl: "https://www.google.com/maps/search/?api=1&query=Chase+Park+Chicago+IL",
      canceled: false
    }
  ]
};

const CALENDAR_MONTHS = [
  { year: 2026, month: 11, label: "December 2026" },
  { year: 2027, month: 0, label: "January 2027" },
  { year: 2027, month: 1, label: "February 2027" },
  { year: 2027, month: 2, label: "March 2027" }
];

const state = {
  games: [],
  practices: [],
  allEvents: [],
  filter: "all", // "all" | "game" | "practice"
  view: "list",
  calMonthIndex: 0,
  selectedCalDateKey: null
};

// ============================================================================
// DATE HELPERS (CHICAGO CENTRAL TIME)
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

// Generate weekly Tuesday (4:15 PM CT) & Friday (3:00 PM CT) practices:
// Pre-break week (Dec 15 & Dec 18, 2026) + regular season (Jan 5 – Mar 5, 2027)
function buildSeasonPractices() {
  const practices = [];
  const makePractice = (ymd, isTue) => ({
    id: `practice-${ymd}`,
    eventType: "practice",
    start: `${ymd}T${isTue ? "16:15:00" : "15:00:00"}-06:00`,
    end: `${ymd}T${isTue ? "17:30:00" : "16:15:00"}-06:00`,
    title: "Practice",
    shortTime: isTue ? "4:15p" : "3:00p",
    location: "Alcott Elementary Gym",
    mapsUrl: ALCOTT_GYM_MAPS
  });

  practices.push(makePractice("2026-12-15", true));
  practices.push(makePractice("2026-12-18", false));

  const start = new Date("2027-01-05T12:00:00Z");
  const end = new Date("2027-03-05T12:00:00Z");

  for (let d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
    const dow = d.getUTCDay();
    if (dow !== 2 && dow !== 5) continue; // Tuesday = 2, Friday = 5

    const yyyy = d.getUTCFullYear();
    const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
    const dd = String(d.getUTCDate()).padStart(2, "0");
    practices.push(makePractice(`${yyyy}-${mm}-${dd}`, dow === 2));
  }
  return practices;
}

// ============================================================================
// INIT
// ============================================================================
document.addEventListener("DOMContentLoaded", async () => {
  let rawSchedule = FALLBACK_SCHEDULE;
  try {
    const res = await fetch("data/schedule.json");
    if (res.ok) {
      rawSchedule = await res.json();
    }
  } catch {
    // Fallback used when opened directly via file://
  }

  state.games = (rawSchedule.games || [])
    .filter((g) => !g.canceled)
    .map((g) => ({ ...g, eventType: "game" }))
    .sort((a, b) => new Date(a.start) - new Date(b.start));

  state.practices = buildSeasonPractices();
  state.allEvents = [...state.games, ...state.practices].sort(
    (a, b) => new Date(a.start) - new Date(b.start)
  );

  updateCounts();
  renderUpcomingGame();
  renderScheduleList();
  renderCalendar();
  bindControls();
});

function getNextUpcomingGame() {
  const now = new Date();
  return state.games.find((g) => new Date(g.end) > now) || state.games[0];
}

function updateCounts() {
  document.getElementById("countGames").textContent = state.games.length;
  document.getElementById("countPractices").textContent = state.practices.length;
  updateHeaderCountText();
}

function updateHeaderCountText() {
  const el = document.getElementById("scheduleTotalCount");
  if (state.filter === "game") {
    el.textContent = `Games ${state.games.length}`;
  } else if (state.filter === "practice") {
    el.textContent = `Practices ${state.practices.length}`;
  } else {
    el.textContent = `All ${state.allEvents.length}`;
  }
}

// ============================================================================
// UPCOMING GAME DETAILS HERO
// ============================================================================
function renderUpcomingGame() {
  const next = getNextUpcomingGame();
  if (!next) return;

  document.getElementById("nextGameCountdown").textContent = formatCountdown(next.start);

  document.getElementById("nextGameHeading").innerHTML = `
    ALCOTT <span class="vs-word">VS.</span> <span class="opp-name">${next.opponent}</span>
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
}

// ============================================================================
// EDITORIAL LIST VIEW (GAMES + PRACTICES + MARCH TBD PLAYOFFS)
// ============================================================================
function renderScheduleList() {
  const container = document.getElementById("scheduleListView");
  container.innerHTML = "";

  const now = new Date();
  const nextGame = getNextUpcomingGame();

  const items = state.allEvents.filter((ev) => {
    if (state.filter === "all") return true;
    return ev.eventType === state.filter;
  });

  let currentMonth = "";

  items.forEach((ev) => {
    const monthLabel = fmtDate(ev.start, { month: "long", year: "numeric" });
    if (monthLabel !== currentMonth) {
      currentMonth = monthLabel;
      const divider = document.createElement("div");
      divider.className = "month-divider";
      divider.textContent = monthLabel;
      container.appendChild(divider);
    }

    const isPast = new Date(ev.end) < now;
    const dayStr = fmtDate(ev.start, { weekday: "short" }).toUpperCase();
    const mdStr = fmtDate(ev.start, { month: "short", day: "2-digit" }).toUpperCase();
    const timeStr = fmtDate(ev.start, { hour: "numeric", minute: "2-digit" });

    const row = document.createElement("div");
    row.setAttribute("role", "listitem");

    if (ev.eventType === "game") {
      const isNext = nextGame && ev.id === nextGame.id;
      const arriveStr = fmtDate(ev.arrival, { hour: "numeric", minute: "2-digit" });
      row.className = `event-row event-row--game ${isNext ? "is-next" : ""} ${isPast ? "is-past" : ""}`;
      row.innerHTML = `
        <div class="event-row__date">
          <span class="event-row__day">${dayStr}</span>
          <span class="event-row__md">${mdStr}</span>
        </div>

        <div class="event-row__title">
          <span class="event-row__prefix">vs.</span>
          <span class="event-row__name">${ev.opponent}</span>
          ${isNext ? `<span class="next-tag-inline">NEXT UP</span>` : ""}
        </div>

        <div class="event-row__time">
          <span class="event-row__tipoff">${timeStr}</span>
          <span class="event-row__arrive">Arrive ${arriveStr}</span>
        </div>

        <div class="event-row__loc">
          <a href="${ev.mapsUrl}" target="_blank" rel="noopener">
            <span>${ev.location}</span>
            <span aria-hidden="true">↗</span>
          </a>
        </div>
      `;
    } else {
      row.className = `event-row event-row--practice ${isPast ? "is-past" : ""}`;
      row.innerHTML = `
        <div class="event-row__date">
          <span class="event-row__day">${dayStr}</span>
          <span class="event-row__md">${mdStr}</span>
        </div>

        <div class="event-row__title">
          <span class="event-row__name">Practice</span>
        </div>

        <div class="event-row__time">
          <span class="event-row__tipoff">${timeStr}</span>
        </div>

        <div class="event-row__loc">
          <a href="${ev.mapsUrl}" target="_blank" rel="noopener">
            <span>${ev.location}</span>
            <span aria-hidden="true">↗</span>
          </a>
        </div>
      `;
    }

    container.appendChild(row);
  });

  // Append "Mar TBD - Playoffs" after the March 01 game (when viewing All or Games)
  if (state.filter !== "practice") {
    if (currentMonth !== "March 2027") {
      const divider = document.createElement("div");
      divider.className = "month-divider";
      divider.textContent = "March 2027";
      container.appendChild(divider);
    }

    const playoffRow = document.createElement("div");
    playoffRow.className = "event-row event-row--playoffs";
    playoffRow.setAttribute("role", "listitem");
    playoffRow.innerHTML = `
      <div class="event-row__date">
        <span class="event-row__day">POSTSEASON</span>
        <span class="event-row__md">MAR TBD</span>
      </div>

      <div class="event-row__title">
        <span class="event-row__name">Playoffs</span>
      </div>

      <div class="event-row__time">
        <span class="event-row__tipoff">TBD</span>
      </div>

      <div class="event-row__loc">
        <span class="event-row__loc-tbd">Location &amp; Matchup TBD</span>
      </div>
    `;
    container.appendChild(playoffRow);
  }
}

// ============================================================================
// MINIMALISTIC CALENDAR VIEW (ALL GAMES + ALL PRACTICES)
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

  // Map all filtered events by YYYY-MM-DD (Chicago time)
  const eventsByDate = new Map();
  state.allEvents.forEach((ev) => {
    if (state.filter !== "all" && ev.eventType !== state.filter) return;
    const key = getChicagoDateKey(ev.start);
    if (!eventsByDate.has(key)) eventsByDate.set(key, []);
    eventsByDate.get(key).push(ev);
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
    const dayEvents = eventsByDate.get(dateKey) || [];
    const hasGame = dayEvents.some((e) => e.eventType === "game");
    const hasAny = dayEvents.length > 0;

    const cell = document.createElement("div");
    cell.className = `cal-cell ${hasAny ? "cal-cell--interactive" : ""} ${hasGame ? "cal-cell--has-game" : ""} ${state.selectedCalDateKey === dateKey ? "is-selected" : ""}`;

    let inner = `<span class="cal-cell__num">${d}</span>`;
    dayEvents.forEach((ev) => {
      if (ev.eventType === "game") {
        inner += `<div class="cal-event-game">vs. ${ev.opponent}<span>@ ${ev.location}</span></div>`;
      } else {
        inner += `<div class="cal-event-practice">Practice · ${ev.shortTime}</div>`;
      }
    });

    cell.innerHTML = inner;

    if (hasAny) {
      cell.addEventListener("click", () => {
        state.selectedCalDateKey = dateKey;
        renderCalendar();
        showCalendarDetail(dayEvents);
      });
    }

    grid.appendChild(cell);
  }
}

function showCalendarDetail(dayEvents) {
  const detail = document.getElementById("calendarDayDetail");
  detail.classList.remove("is-hidden");
  detail.innerHTML = "";

  dayEvents.forEach((ev) => {
    const dateStr = fmtDate(ev.start, { weekday: "long", month: "long", day: "numeric" });
    const timeStr = fmtDate(ev.start, { hour: "numeric", minute: "2-digit" });
    const item = document.createElement("div");
    item.className = "cal-detail-item";

    if (ev.eventType === "game") {
      const arriveStr = fmtDate(ev.arrival, { hour: "numeric", minute: "2-digit" });
      item.innerHTML = `
        <div>
          <h3>VS. ${ev.opponent}</h3>
          <p>${dateStr} · ${timeStr} (Arrive ${arriveStr})</p>
        </div>
        <a href="${ev.mapsUrl}" target="_blank" rel="noopener">@ ${ev.location} ↗</a>
      `;
    } else {
      item.innerHTML = `
        <div>
          <h3>PRACTICE</h3>
          <p>${dateStr} · ${timeStr}</p>
        </div>
        <a href="${ev.mapsUrl}" target="_blank" rel="noopener">@ ${ev.location} ↗</a>
      `;
    }
    detail.appendChild(item);
  });
}

// ============================================================================
// CONTROLS (GAMES / PRACTICES / CLEAR + LIST / CALENDAR)
// ============================================================================
function bindControls() {
  const btnGames = document.getElementById("btnFilterGames");
  const btnPractices = document.getElementById("btnFilterPractices");
  const btnClear = document.getElementById("btnClearFilter");

  function setFilter(nextFilter) {
    // Clicking the already-active filter button toggles back to all
    state.filter = state.filter === nextFilter ? "all" : nextFilter;

    btnGames.classList.toggle("is-active", state.filter === "game");
    btnGames.setAttribute("aria-pressed", String(state.filter === "game"));

    btnPractices.classList.toggle("is-active", state.filter === "practice");
    btnPractices.setAttribute("aria-pressed", String(state.filter === "practice"));

    btnClear.classList.toggle("is-inactive", state.filter === "all");

    state.selectedCalDateKey = null;
    document.getElementById("calendarDayDetail").classList.add("is-hidden");

    updateHeaderCountText();
    renderScheduleList();
    renderCalendar();
  }

  btnGames.addEventListener("click", () => setFilter("game"));
  btnPractices.addEventListener("click", () => setFilter("practice"));

  const clearAction = () => {
    if (state.filter !== "all") setFilter("all");
  };
  btnClear.addEventListener("click", clearAction);
  btnClear.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      clearAction();
    }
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
}
