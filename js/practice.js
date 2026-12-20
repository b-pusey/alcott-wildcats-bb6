// ============================================================================
// DEDICATED PRACTICE SCHEDULE — TUESDAYS 4:15 PM & FRIDAYS 3:00 PM
// ============================================================================

const ALCOTT_GYM_MAPS =
  "https://www.google.com/maps/search/?api=1&query=Alcott+Elementary+School+2625+N+Orchard+St+Chicago+IL";
const CPS_SKIP_DATES = new Set(["2027-01-29", "2027-02-23"]);

function buildSeasonPractices() {
  const practices = [];
  const makePractice = (ymd, isTue) => ({
    id: TEAMSNAP_PRACTICE_IDS[ymd] || `practice-${ymd}`,
    start: `${ymd}T${isTue ? "16:15:00" : "15:00:00"}-06:00`,
    end: `${ymd}T${isTue ? "17:30:00" : "16:15:00"}-06:00`,
    location: "Alcott Gym",
    isAltLocation: false,
    mapsUrl: ALCOTT_GYM_MAPS
  });

  // Pre-break week (Dec 15 & Dec 18, 2026) + winter break + regular season (Jan 5 – Feb 26, 2027)
  practices.push(makePractice("2026-12-15", true));
  practices.push(makePractice("2026-12-18", false));
  practices.push({
    id: "377590825",
    start: "2026-12-31T09:00:00-06:00",
    end: "2026-12-31T12:00:00-06:00",
    timeLabel: "9:00 AM–12:00 PM",
    location: "The Ray · 2235 N Sheffield Ave",
    isAltLocation: true,
    mapsUrl: "https://www.google.com/maps/search/?api=1&query=Ray+Meyer+Fitness+and+Recreation+Center+2235+N+Sheffield+Ave+Chicago+IL"
  });
  practices.push({
    id: "377590826",
    start: "2027-01-02T09:00:00-06:00",
    end: "2027-01-02T12:00:00-06:00",
    timeLabel: "9:00 AM–12:00 PM",
    location: "Brian's Church · 822 N Clark St",
    isAltLocation: true,
    mapsUrl: "https://www.google.com/maps/search/?api=1&query=822+N+Clark+St+Chicago+IL"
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

document.addEventListener("DOMContentLoaded", async () => {
  const [roster, rsvp] = await Promise.all([
    loadJSON("data/roster.json").catch(() => ({ players: [] })),
    loadJSON("data/rsvp.json").catch(() => ({ practices: {} }))
  ]);
  const players = roster.players || [];
  const practiceRsvp = rsvp.practices || {};
  const practices = buildSeasonPractices();
  const now = new Date();
  const next = practices.find((p) => new Date(p.end) > now) || practices[0];

  if (next) {
    const dow = fmtDate(next.start, { weekday: "short" }).toUpperCase();
    const md = fmtDate(next.start, { month: "short", day: "2-digit" }).toUpperCase();
    const nextTime = next.timeLabel || fmtTime(next.start);
    const nextLoc = next.location ? ` · ${next.location}` : "";
    document.getElementById("nextPracticeText").textContent = `${dow} ${md} · ${nextTime}${nextLoc}`;
  }

  const grid = document.getElementById("practiceGrid");
  grid.innerHTML = "";
  practices.forEach((p) => {
    const isPast = new Date(p.end) <= now;
    const isNext = next && p.id === next.id;
    const dow = fmtDate(p.start, { weekday: "short" }).toUpperCase();
    const md = fmtDate(p.start, { month: "short", day: "2-digit" }).toUpperCase();
    const timeText = p.timeLabel || fmtTime(p.start);
    const rsvpMap = practiceRsvp[p.id] || {};
    const c = summarizeRsvp(players, rsvpMap);
    const rsvpBadge = c.responded
      ? `<span class="rsvp-mini">${c.in} IN${c.out ? ` · ${c.out} OUT` : ""}</span>`
      : `<span class="rsvp-mini rsvp-mini--empty">RSVP</span>`;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `prac-chip ${isPast ? "is-past" : ""} ${isNext ? "is-next" : ""}`;
    btn.setAttribute("role", "listitem");
    btn.style.cursor = "pointer";
    btn.style.inlineSize = "100%";
    btn.innerHTML = `
      <div class="prac-chip__left">
        <span class="prac-chip__dow">${dow}</span>
        <strong class="prac-chip__date">${md}</strong>
      </div>
      <div class="prac-chip__right">
        <div class="prac-chip__top">
          ${isNext ? `<span class="prac-chip__next-tag">NEXT</span>` : ""}
          ${rsvpBadge}
          <span class="prac-chip__time">${escapeHTML(timeText)}</span>
        </div>
        <span class="prac-chip__loc ${p.isAltLocation ? "is-alt-loc" : ""}">${escapeHTML(p.location)}</span>
      </div>`;
    btn.addEventListener("click", () => openPracticeRsvpModal(p, players, rsvpMap));
    grid.appendChild(btn);
  });
});
