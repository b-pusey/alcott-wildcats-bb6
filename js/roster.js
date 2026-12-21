// ============================================================================
// ALCOTT WILDCATS — 16-BIT NBA JAM / TECMO BOWL ARCADE ROSTER
// Zero youth PII: reads ONLY first, 1-letter lastInitial, and jersey number
// from data/roster.json. No stats, no fluff.
// ============================================================================

const POSES = [
  {
    id: "dribble",
    label: "CROSSOVER",
    img: "assets/roster/anim-dribble.gif",
    stampX: "51%",
    stampY: "56.5%",
    stampSize: "clamp(1.25rem, 1.9vw, 1.7rem)"
  },
  {
    id: "spin",
    label: "FINGER SPIN",
    img: "assets/roster/anim-spin.gif",
    stampX: "50%",
    stampY: "53.5%",
    stampSize: "clamp(1.25rem, 1.9vw, 1.7rem)"
  },
  {
    id: "shoot",
    label: "JUMPER",
    img: "assets/roster/anim-shoot.gif",
    stampX: "51%",
    stampY: "49.5%",
    stampSize: "clamp(1.15rem, 1.7vw, 1.55rem)"
  }
];

let players = [];
let activeIndex = 0;
let isFlipped = false;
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
      <text
        x="90" y="78"
        text-anchor="middle"
        font-family="'Bungee', 'Oswald', sans-serif"
        font-size="${fontSize}"
        fill="#040915"
        stroke="#040915"
        stroke-width="${isFire ? 15 : 13}"
        stroke-linejoin="round"
        transform="translate(5, 7)"
      >${escapeHTML(label)}</text>
      <text
        x="90" y="78"
        text-anchor="middle"
        font-family="'Bungee', 'Oswald', sans-serif"
        font-size="${fontSize}"
        fill="${extrudeColor}"
        stroke="${extrudeColor}"
        stroke-width="${isFire ? 11 : 9}"
        stroke-linejoin="round"
        transform="translate(2.5, 3.5)"
      >${escapeHTML(label)}</text>
      <text
        x="90" y="78"
        text-anchor="middle"
        font-family="'Bungee', 'Oswald', sans-serif"
        font-size="${fontSize}"
        fill="none"
        stroke="#040915"
        stroke-width="${isFire ? 11 : 9}"
        stroke-linejoin="round"
      >${escapeHTML(label)}</text>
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

function preloadAssets() {
  POSES.forEach((pose) => {
    const img = new Image();
    img.src = pose.img;
  });
  const headshot = new Image();
  headshot.src = "assets/roster/headshot-back.webp";
}

function triggerPop(el, className) {
  if (!el) return;
  el.classList.remove(className);
  void el.offsetWidth;
  el.classList.add(className);
}

function setFlipped(nextFlipped) {
  isFlipped = Boolean(nextFlipped);
  const flipper = document.getElementById("cardFlipper");
  if (flipper) {
    flipper.classList.toggle("is-flipped", isFlipped);
  }
}

function renderHero(animateCard = false, animatePose = false) {
  const player = players[activeIndex];
  if (!player) return;

  const pose = getPoseForPlayer(player);
  const displayName = publicName(player).toUpperCase();
  const numStr = String(player.number);

  // Front face
  const cardScene = document.querySelector(".card-scene");
  const spriteWrap = document.getElementById("heroSpriteWrap");
  const heroImg = document.getElementById("heroPoseImg");
  const heroStamp = document.getElementById("heroJerseyStamp");
  const heroPoseBadge = document.getElementById("heroPoseBadge");
  const heroNumber = document.getElementById("heroNumber");
  const heroPlayerName = document.getElementById("heroPlayerName");

  heroImg.src = pose.img;
  heroImg.alt = `${publicName(player)} — ${pose.label} animated pixel-art pose`;
  heroPoseBadge.textContent = pose.label;
  heroNumber.innerHTML = renderArcadeNumberSVG(player.number, "fire");
  heroPlayerName.textContent = displayName;

  if (heroStamp) {
    heroStamp.textContent = numStr;
    heroStamp.style.setProperty("--stamp-x", pose.stampX);
    heroStamp.style.setProperty("--stamp-y", pose.stampY);
    heroStamp.style.setProperty("--stamp-size", pose.stampSize);
  }

  // Back face
  const backCardNumber = document.getElementById("backCardNumber");
  const backJerseyStamp = document.getElementById("backJerseyStamp");
  const backPlayerName = document.getElementById("backPlayerName");
  const backSignatureMove = document.getElementById("backSignatureMove");
  const backHeadshotImg = document.getElementById("backHeadshotImg");

  if (backCardNumber) backCardNumber.innerHTML = renderArcadeNumberSVG(player.number, "fire");
  if (backJerseyStamp) backJerseyStamp.textContent = numStr;
  if (backPlayerName) backPlayerName.textContent = displayName;
  if (backSignatureMove) backSignatureMove.textContent = pose.label;
  if (backHeadshotImg) backHeadshotImg.alt = `${publicName(player)} — Alcott Wildcats collector card headshot`;

  if (animateCard && !isFlipped) triggerPop(cardScene, "is-popping");
  if (animatePose) triggerPop(spriteWrap, "is-switching");
}

function renderList() {
  const list = document.getElementById("rosterGrid");
  if (!list) return;

  list.innerHTML = players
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
          <span class="player-tile__name">${escapeHTML(name)}</span>
          <span class="player-tile__pose">${escapeHTML(pose.label)}</span>
        </button>
      `;
    })
    .join("");
}

function selectPlayer(index) {
  if (!players.length) return;
  activeIndex = ((index % players.length) + players.length) % players.length;
  renderHero(true, false);
  renderList();
}

function cycleActivePose() {
  const player = players[activeIndex];
  if (!player) return;
  const current = playerPoseIndex.get(player.id) ?? 0;
  playerPoseIndex.set(player.id, (current + 1) % POSES.length);
  renderHero(false, true);
  renderList();
}

function bindEvents() {
  const list = document.getElementById("rosterGrid");
  const btnPrev = document.getElementById("btnPrevPlayer");
  const btnNext = document.getElementById("btnNextPlayer");
  const btnPose = document.getElementById("btnSwitchPose");
  const btnFlipFront = document.getElementById("btnFlipFront");
  const btnFlipBack = document.getElementById("btnFlipBack");
  const heroStage = document.getElementById("heroStage");
  const heroBackBody = document.getElementById("heroBackBody");

  list?.addEventListener("click", (e) => {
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

  btnFlipFront?.addEventListener("click", () => setFlipped(true));
  btnFlipBack?.addEventListener("click", () => setFlipped(false));
  heroStage?.addEventListener("click", () => setFlipped(true));
  heroBackBody?.addEventListener("click", () => setFlipped(false));

  document.addEventListener("keydown", (e) => {
    if (e.target && ["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName)) return;
    if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      e.preventDefault();
      selectPlayer(activeIndex - 1);
    } else if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      e.preventDefault();
      selectPlayer(activeIndex + 1);
    } else if (e.key === "r" || e.key === "R") {
      e.preventDefault();
      cycleActivePose();
    } else if (e.key === "f" || e.key === "F") {
      e.preventDefault();
      setFlipped(!isFlipped);
    }
  });
}

async function initRoster() {
  preloadAssets();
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
    renderList();
  } catch (err) {
    console.error("Failed to load roster:", err);
    const heroName = document.getElementById("heroPlayerName");
    if (heroName) heroName.textContent = "ROSTER UNAVAILABLE";
  }
}

document.addEventListener("DOMContentLoaded", initRoster);
