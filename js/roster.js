// ============================================================================
// ALCOTT WILDCATS — CLEAN MINECRAFT ROSTER (HEADSHOT · NAME · JERSEY NUMBER)
// ============================================================================

document.addEventListener("DOMContentLoaded", async () => {
  const data = await loadJSON("data/roster.json");
  const players = data.players || [];

  const countEl = document.getElementById("rosterCount");
  if (countEl) countEl.textContent = `${players.length} PLAYERS`;

  const grid = document.getElementById("rosterGrid");
  grid.innerHTML = players.map((p) => {
    const slug = p.first.toLowerCase();
    const display = publicName(p).toUpperCase();
    const numStr = String(p.number);

    return `
      <article class="player-tile">
        <span class="player-tile__wm-num" aria-hidden="true">${numStr}</span>
        <div class="player-tile__left">
          <div class="player-tile__avatar-wrap">
            <img
              src="assets/roster-mc/${slug}.png"
              alt="${escapeHTML(publicName(p))}"
              class="player-tile__avatar"
              width="76"
              height="76"
              loading="lazy"
            >
          </div>
          <h2 class="player-tile__name">${escapeHTML(display)}</h2>
        </div>
        <div class="player-tile__num" aria-label="Jersey number ${numStr}">
          <span class="player-tile__hash">#</span>${numStr}
        </div>
      </article>
    `;
  }).join("");
});
