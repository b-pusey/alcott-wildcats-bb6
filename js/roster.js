// ============================================================================
// ALCOTT WILDCATS — 16-BIT NBA JAM / BOUNCY HOOPS ARCADE ROSTER
// Zero youth PII: reads ONLY first, 1-letter lastInitial, and jersey number
// from data/roster.json. No stats, no fluff.
// ============================================================================

const POSES = [
  { id: "spin", label: "SPINNING", img: "assets/roster/pose-spin.webp" },
  { id: "dribble", label: "CROSSOVER", img: "assets/roster/pose-dribble.webp" },
  { id: "shoot", label: "JUMPER", img: "assets/roster/pose-shoot.webp" },
  { id: "hold", label: "THUMBS UP", img: "assets/roster/pose-hold.webp" }
];

let players = [];
let activeIndex = 0;
const playerPoseIndex = new Map();
let svgUid = 0;

/**
 * Renders a chunky 16-bit NBA Jam 3D beveled arcade jersey number SVG.
 * @param {number|string} num - Jersey number (e.g., 3, 33)
 * @param {"fire"|"chrome"} variant - "fire" (gold-to-orange) or "chrome" (cyan-to-white)
 */
function renderArcadeNumberSVG(num, variant = "fire") {
  const uid = ++svgUid;
  const gradId = `jamGrad_${variant}_${uid}`;
  const label = `#${num}`;
  const isFire = variant === "fire";
  const isHero = isFire;

  const stops = isFire
    ? `
      <stop offset="0%" stop-color="#fffbeb" />
      <stop offset="28%" stop-color="#fde047" />
      <stop offset="62%" stop-color="#f59e0b" />
      <stop offset="100%" stop-color="#ea580c" />
    `
    : `
      <stop offset="0%" stop-color="#ffffff" />
      <stop offset="35%" stop-color="#bae6fd" />
      <stop offset="72%" stop-color="#38bdf8" />
      <stop offset="100%" stop-color="#0284c7" />
    `;

  const extrudeColor = isFire ? "#7c2d12" : "#0b1938";
  const rimHighlight = isFire ? "#fef9c3" : "#e0f2fe";
  const fontSize = label.length >= 3 ? 66 : 74;

  return `
    <svg class="jam-num-svg" viewBox="0 0 180 104" role="img" aria-label="Jersey number ${escapeHTML(num)}" focusable="false">
      <defs>
        <linearGradient id="${gradId}" x1="0%" y1="0%" x2="0%" y2="100%">
          ${stops}
        </linearGradient>
      </defs>
      <!-- Deep 3D pixel extrusion shadow -->
      <text
        x="90" y="78"
        text-anchor="middle"
        font-family="'Bungee', 'Oswald', sans-serif"
        font-size="${fontSize}"
        fill="#040915"
        stroke="#040915"
        stroke-width="${isHero ? 15 : 13}"
        stroke-linejoin="round"
        transform="translate(5, 7)"
      >${escapeHTML(label)}</text>
      <!-- Mid bevel extrusion -->
      <text
        x="90" y="78"
        text-anchor="middle"
        font-family="'Bungee', 'Oswald', sans-serif"
        font-size="${fontSize}"
        fill="${extrudeColor}"
        stroke="${extrudeColor}"
        stroke-width="${isHero ? 11 : 9}"
        stroke-linejoin="round"
        transform="translate(2.5, 3.5)"
      >${escapeHTML(label)}</text>
      <!-- Outer dark arcade pixel border -->
      <text
        x="90" y="78"
        text-anchor="middle"
        font-family="'Bungee', 'Oswald', sans-serif"
        font-size="${fontSize}"
        fill="none"
        stroke="#040915"
        stroke-width="${isHero ? 11 : 9}"
        stroke-linejoin="round"
      >${escapeHTML(label)}</text>
      <!-- Bright beveled gradient face -->
      <text
        x="90" y="78"
        text-anchor="middle"
        font-family="'Bungee', 'Oswald', sans-serif"
        font-size="${fontSize}"
        fill="url(#${gradId})"
        stroke="${rimHighlight}"
        stroke-width="1.4"
        stroke-linejoin="round"
      >${escapeHTML(label)}</text>
    </svg>
  `;
}

function getPoseForPlayer(player) {
  const idx = playerPoseIndex.get(player.id) ?? 0;
  return POSES[idx % POSES.length];
}

function preloadPoses() {
  POSES.forEach((pose) => {
    const img = new Image();
    img.src = pose.img;
  });
}

function triggerPop(el, className) {
  if (!el) return;
  el.classList.remove(className);
  void el.offsetWidth;
  el.classList.add(className);
}

function renderHero(animateCard = false, animatePose = false) {
  const player = players[activeIndex];
  if (!player) return;

  const pose = getPoseForPlayer(player);
  const displayName = publicName(player).toUpperCase();

  const heroCard = document.getElementById("heroCard");
  const heroImg = document.getElementById("heroPoseImg");
  const heroPoseBadge = document.getElementById("heroPoseBadge");
  const heroNumber = document.getElementById("heroNumber");
  const heroPlayerName = document.getElementById("heroPlayerName");

  heroImg.src = pose.img;
  heroImg.alt = `${publicName(player)} — ${pose.label} pixel-art pose`;
  heroPoseBadge.textContent = pose.label;
  heroNumber.innerHTML = renderArcadeNumberSVG(player.number, "fire");
  heroPlayerName.textContent = displayName;

  if (animateCard) triggerPop(heroCard, "is-popping");
  if (animatePose) triggerPop(heroImg, "is-switching");
}

function renderGrid() {
  const grid = document.getElementById("rosterGrid");
  if (!grid) return;

  const tilesMarkup = players
    .map((p, idx) => {
      const isSelected = idx === activeIndex;
      const pose = getPoseForPlayer(p);
      const name = publicName(p);

      return `
        <button
          type="button"
          class="player-tile"
          role="option"
          aria-selected="${isSelected ? "true" : "false"}"
          data-index="${idx}"
        >
          <span class="player-tile__num" aria-hidden="true">
            ${renderArcadeNumberSVG(p.number, isSelected ? "fire" : "chrome")}
          </span>
          <span class="player-tile__info">
            <span class="player-tile__name">${escapeHTML(name)}</span>
            <span class="player-tile__pose">${escapeHTML(pose.label)}</span>
          </span>
        </button>
      `;
    })
    .join("");

  const crestTile = `
    <div class="roster-crest-tile" aria-hidden="true">
      <img src="assets/wildcat-mascot.png" alt="" class="roster-crest-tile__img" width="48" height="48">
      <span class="roster-crest-tile__label">ALCOTT<br>WILDCATS</span>
    </div>
  `;

  grid.innerHTML = tilesMarkup + crestTile;
}

function selectPlayer(index) {
  if (!players.length) return;
  activeIndex = ((index % players.length) + players.length) % players.length;
  renderHero(true, false);
  renderGrid();
}

function cycleActivePose() {
  const player = players[activeIndex];
  if (!player) return;
  const current = playerPoseIndex.get(player.id) ?? 0;
  playerPoseIndex.set(player.id, (current + 1) % POSES.length);
  renderHero(false, true);
  renderGrid();
}

function bindEvents() {
  const grid = document.getElementById("rosterGrid");
  const btnPrev = document.getElementById("btnPrevPlayer");
  const btnNext = document.getElementById("btnNextPlayer");
  const btnPose = document.getElementById("btnSwitchPose");

  grid?.addEventListener("click", (e) => {
    const tile = e.target.closest(".player-tile");
    if (!tile) return;
    const idx = Number(tile.dataset.index);
    if (Number.isInteger(idx)) {
      selectPlayer(idx);
    }
  });

  btnPrev?.addEventListener("click", () => selectPlayer(activeIndex - 1));
  btnNext?.addEventListener("click", () => selectPlayer(activeIndex + 1));
  btnPose?.addEventListener("click", () => cycleActivePose());

  document.addEventListener("keydown", (e) => {
    if (e.target && ["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName)) return;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      selectPlayer(activeIndex - 1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      selectPlayer(activeIndex + 1);
    } else if (e.key === "r" || e.key === "R") {
      e.preventDefault();
      cycleActivePose();
    }
  });
}

async function initRoster() {
  preloadPoses();
  bindEvents();

  try {
    const data = await loadJSON("data/roster.json");
    players = [...(data.players || [])].sort((a, b) => Number(a.number) - Number(b.number));
    players.forEach((p, idx) => {
      playerPoseIndex.set(p.id, idx % POSES.length);
    });

    const countEl = document.getElementById("rosterCount");
    if (countEl) countEl.textContent = `${players.length} WILDCATS`;

    activeIndex = 0;
    renderHero(false, false);
    renderGrid();
  } catch (err) {
    console.error("Failed to load roster:", err);
    const heroName = document.getElementById("heroPlayerName");
    if (heroName) heroName.textContent = "ROSTER UNAVAILABLE";
  }
}

document.addEventListener("DOMContentLoaded", initRoster);
