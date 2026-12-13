// ============================================================================
// SCHEDULE PAGE
// ============================================================================

const CALENDAR_MONTHS = [
  { year: 2026, month: 11, label: "December 2026" },
  { year: 2027, month: 0, label: "January 2027" },
  { year: 2027, month: 1, label: "February 2027" },
  { year: 2027, month: 2, label: "March 2027" }
];

const ALCOTT_GYM_MAPS =
  "https://www.google.com/maps/search/?api=1&query=Alcott+Elementary+School+2625+N+Orchard+St+Chicago+IL";

const state = {
  games: [],
  practices: [],
  allEvents: [],
  filter: "all",
  view: "list",
  calMonthIndex: 0,
  selectedCalDateKey: null
};

// Weekly Tuesday 4:15 PM + Friday 3:00 PM practices:
// Pre-break week (Dec 15 & Dec 18, 2026) + regular season (Jan 5 – Mar 5, 2027, CST)
function buildSeasonPractices() {
  const practices = [];
  const makePractice = (ymd, isTue) => ({
    id: `practice-${ymd}`,
    eventType: "practice",
    start: `${ymd}T${isTue ? "16:15:00" : "15:00:00"}-06:00`,
    end: `${ymd}T${isTue ? "17:30:00" : "16:15:00"}-06:00`,
    shortTime: isTue ? "4:15p" : "3:00p",
    location: "Alcott Elementary Gym",
    mapsUrl: ALCOTT_GYM_MAPS
  });

  practices.push(makePractice("2026-12-15", true));
  practices.push(makePractice("2026-12-18", false));

  const end = new Date("2027-03-05T12:00:00Z");
  for (let d = new Date("2027-01-05T12:00:00Z"); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
    const dow = d.getUTCDay();
    if (dow !== 2 && dow !== 5) continue;
    practices.push(makePractice(d.toISOString().slice(0, 10), dow === 2));
  }
  return practices;
}

document.addEventListener("DOMContentLoaded", async () => {
  const schedule = await loadJSON("data/schedule.json");
  state.games = schedule.games
    .filter((g) => !g.canceled)
    .map((g) => ({ ...g, eventType: "game" }))
    .sort((a, b) => new Date(a.start) - new Date(b.start));
  state.practices = buildSeasonPractices();
  state.allEvents = [...state.games, ...state.practices].sort((a, b) => new Date(a.start) - new Date(b.start));

  document.getElementById("countGames").textContent = state.games.length;
  document.getElementById("countPractices").textContent = state.practices.length;
  updateHeaderCount();
  renderUpcomingGame();
  renderScheduleList();
  renderCalendar();
  bindControls();
});

function getNextUpcomingGame() {
  const now = new Date();
  return state.games.find((g) => new Date(g.end) > now) || state.games[0];
}

function updateHeaderCount() {
  const el = document.getElementById("scheduleTotalCount");
  if (state.filter === "game") el.textContent = `Games ${state.games.length}`;
  else if (state.filter === "practice") el.textContent = `Practices ${state.practices.length}`;
  else el.textContent = `All ${state.allEvents.length}`;
}

function renderUpcomingGame() {
  const heading = document.getElementById("nextGameHeading");
  const next = getNextUpcomingGame();
  if (!heading || !next) return;
  document.getElementById("nextGameCountdown").textContent = formatCountdown(next.start);
  heading.innerHTML =
    `ALCOTT <span class="vs-word">VS.</span> <span class="opp-name">${escapeHTML(next.opponent)}</span>`;
  document.getElementById("nextGameDate").textContent = fmtDate(next.start, {
    weekday: "short", month: "short", day: "numeric", year: "numeric"
  });
  document.getElementById("nextGameTime").textContent = fmtTime(next.start);
  document.getElementById("nextGameArrival").textContent = `Arrive ${fmtTime(next.arrival)}`;
  document.getElementById("nextGameLocation").textContent = next.location;
  document.getElementById("nextGameLocationLink").href = next.mapsUrl;
  document.getElementById("nextGameDetailsLink").href = `game.html?id=${next.id}`;
}

function renderScheduleList() {
  const container = document.getElementById("scheduleListView");
  container.innerHTML = "";
  const now = new Date();
  const nextGame = getNextUpcomingGame();
  const items = state.allEvents.filter((ev) => state.filter === "all" || ev.eventType === state.filter);
  let currentMonth = "";

  const addDivider = (label) => {
    const divider = document.createElement("div");
    divider.className = "month-divider";
    divider.textContent = label;
    container.appendChild(divider);
  };

  items.forEach((ev) => {
    const monthLabel = fmtDate(ev.start, { month: "long", year: "numeric" });
    if (monthLabel !== currentMonth) {
      currentMonth = monthLabel;
      addDivider(monthLabel);
    }

    const isPast = new Date(ev.end) < now;
    const dayStr = fmtDate(ev.start, { weekday: "short" }).toUpperCase();
    const mdStr = fmtDate(ev.start, { month: "short", day: "2-digit" }).toUpperCase();
    const row = document.createElement("div");
    row.setAttribute("role", "listitem");

    if (ev.eventType === "game") {
      const isNext = nextGame && ev.id === nextGame.id;
      const href = `game.html?id=${ev.id}`;
      row.className = `event-row event-row--game ${isNext ? "is-next" : ""} ${isPast ? "is-past" : ""}`;
      row.innerHTML = `
        <div class="event-row__date">
          <span class="event-row__day">${dayStr}</span>
          <span class="event-row__md">${mdStr}</span>
        </div>
        <div class="event-row__title">
          <span class="event-row__prefix">vs.</span>
          <a class="event-row__name" href="${href}">${escapeHTML(ev.opponent)}</a>
          ${isNext ? `<span class="next-tag-inline">NEXT UP</span>` : ""}
        </div>
        <div class="event-row__time">
          <span class="event-row__tipoff">${fmtTime(ev.start)}</span>
          <span class="event-row__arrive">Arrive ${fmtTime(ev.arrival)}</span>
        </div>
        <div class="event-row__loc">
          <a href="${ev.mapsUrl}" target="_blank" rel="noopener"><span>${escapeHTML(ev.location)}</span><span aria-hidden="true">↗</span></a>
        </div>
        <span class="event-row__chev" aria-hidden="true">›</span>`;
      // Whole row opens game details (inner links keep their own behavior)
      row.addEventListener("click", (e) => {
        if (!e.target.closest("a")) location.href = href;
      });
    } else {
      row.className = `event-row event-row--practice ${isPast ? "is-past" : ""}`;
      row.innerHTML = `
        <div class="event-row__date">
          <span class="event-row__day">${dayStr}</span>
          <span class="event-row__md">${mdStr}</span>
        </div>
        <div class="event-row__title"><span class="event-row__name">Practice</span></div>
        <div class="event-row__time"><span class="event-row__tipoff">${fmtTime(ev.start)}</span></div>
        <div class="event-row__loc">
          <a href="${ev.mapsUrl}" target="_blank" rel="noopener"><span>${ev.location}</span><span aria-hidden="true">↗</span></a>
        </div>
        <span></span>`;
    }
    container.appendChild(row);
  });

  if (state.filter !== "practice") {
    if (currentMonth !== "March 2027") addDivider("March 2027");
    const playoffRow = document.createElement("div");
    playoffRow.className = "event-row event-row--playoffs";
    playoffRow.setAttribute("role", "listitem");
    playoffRow.innerHTML = `
      <div class="event-row__date">
        <span class="event-row__day">POSTSEASON</span>
        <span class="event-row__md">MAR TBD</span>
      </div>
      <div class="event-row__title"><span class="event-row__name">Playoffs</span></div>
      <div class="event-row__time"><span class="event-row__tipoff">TBD</span></div>
      <div class="event-row__loc"><span class="event-row__loc-tbd">Location &amp; Matchup TBD</span></div>
      <span></span>`;
    container.appendChild(playoffRow);
  }
}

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
    const cell = document.createElement("div");
    cell.className = `cal-cell ${dayEvents.length ? "cal-cell--interactive" : ""} ${hasGame ? "cal-cell--has-game" : ""} ${state.selectedCalDateKey === dateKey ? "is-selected" : ""}`;
    let inner = `<span class="cal-cell__num">${d}</span>`;
    dayEvents.forEach((ev) => {
      inner += ev.eventType === "game"
        ? `<div class="cal-event-game">vs. ${escapeHTML(ev.opponent)}<span>@ ${escapeHTML(ev.location)}</span></div>`
        : `<div class="cal-event-practice">Practice · ${ev.shortTime}</div>`;
    });
    cell.innerHTML = inner;
    if (dayEvents.length) {
      const game = dayEvents.find((e) => e.eventType === "game");
      cell.addEventListener("click", () => {
        // Game days open the full game page; practice days show the detail strip.
        if (game) {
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
}

function showCalendarDetail(dayEvents) {
  const detail = document.getElementById("calendarDayDetail");
  detail.classList.remove("is-hidden");
  detail.innerHTML = "";
  dayEvents.forEach((ev) => {
    const dateStr = fmtDate(ev.start, { weekday: "long", month: "long", day: "numeric" });
    const item = document.createElement("div");
    item.className = "cal-detail-item";
    item.innerHTML = ev.eventType === "game"
      ? `<div><h3><a href="game.html?id=${ev.id}">VS. ${escapeHTML(ev.opponent)} ›</a></h3>
           <p>${dateStr} · ${fmtTime(ev.start)} (Arrive ${fmtTime(ev.arrival)})</p></div>
         <a href="${ev.mapsUrl}" target="_blank" rel="noopener">@ ${escapeHTML(ev.location)} ↗</a>`
      : `<div><h3>PRACTICE</h3><p>${dateStr} · ${fmtTime(ev.start)}</p></div>
         <a href="${ev.mapsUrl}" target="_blank" rel="noopener">@ ${ev.location} ↗</a>`;
    detail.appendChild(item);
  });
}

function bindControls() {
  const btnGames = document.getElementById("btnFilterGames");
  const btnPractices = document.getElementById("btnFilterPractices");
  const btnClear = document.getElementById("btnClearFilter");

  function setFilter(next) {
    state.filter = state.filter === next ? "all" : next;
    btnGames.setAttribute("aria-pressed", String(state.filter === "game"));
    btnPractices.setAttribute("aria-pressed", String(state.filter === "practice"));
    btnClear.classList.toggle("is-inactive", state.filter === "all");
    state.selectedCalDateKey = null;
    document.getElementById("calendarDayDetail").classList.add("is-hidden");
    updateHeaderCount();
    renderScheduleList();
    renderCalendar();
  }

  btnGames.addEventListener("click", () => setFilter("game"));
  btnPractices.addEventListener("click", () => setFilter("practice"));
  const clear = () => state.filter !== "all" && setFilter("all");
  btnClear.addEventListener("click", clear);
  btnClear.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      clear();
    }
  });

  const listView = document.getElementById("scheduleListView");
  const calView = document.getElementById("scheduleCalendarView");
  document.querySelectorAll("[data-view]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.view = btn.dataset.view;
      document.querySelectorAll("[data-view]").forEach((b) => {
        b.classList.toggle("is-active", b === btn);
        b.setAttribute("aria-selected", String(b === btn));
      });
      listView.classList.toggle("is-hidden", state.view !== "list");
      calView.classList.toggle("is-hidden", state.view !== "calendar");
    });
  });
}
