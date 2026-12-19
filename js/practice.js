// ============================================================================
// DEDICATED PRACTICE SCHEDULE — TUESDAYS 4:15 PM & FRIDAYS 3:00 PM
// ============================================================================

function buildSeasonPractices() {
  const practices = [];
  const makePractice = (ymd, isTue) => ({
    id: `practice-${ymd}`,
    start: `${ymd}T${isTue ? "16:15:00" : "15:00:00"}-06:00`,
    end: `${ymd}T${isTue ? "17:30:00" : "16:15:00"}-06:00`
  });

  // Pre-break week (Dec 15 & Dec 18, 2026) + regular season (Jan 5 – Mar 5, 2027)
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

document.addEventListener("DOMContentLoaded", () => {
  const practices = buildSeasonPractices();
  const now = new Date();
  const next = practices.find((p) => new Date(p.end) > now) || practices[0];

  if (next) {
    const dow = fmtDate(next.start, { weekday: "short" }).toUpperCase();
    const md = fmtDate(next.start, { month: "short", day: "2-digit" }).toUpperCase();
    document.getElementById("nextPracticeText").textContent = `${dow} ${md} · ${fmtTime(next.start)}`;
  }

  const grid = document.getElementById("practiceGrid");
  grid.innerHTML = practices
    .map((p) => {
      const isPast = new Date(p.end) <= now;
      const isNext = next && p.id === next.id;
      const dow = fmtDate(p.start, { weekday: "short" }).toUpperCase();
      const md = fmtDate(p.start, { month: "short", day: "2-digit" }).toUpperCase();
      return `
        <div class="prac-chip ${isPast ? "is-past" : ""} ${isNext ? "is-next" : ""}" role="listitem">
          <div class="prac-chip__left">
            <span class="prac-chip__dow">${dow}</span>
            <strong class="prac-chip__date">${md}</strong>
          </div>
          <div class="prac-chip__right">
            ${isNext ? `<span class="prac-chip__next-tag">NEXT</span>` : ""}
            <span class="prac-chip__time">${fmtTime(p.start)}</span>
          </div>
        </div>`;
    })
    .join("");
});
