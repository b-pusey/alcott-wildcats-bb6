// ============================================================================
// ALCOTT WILDCATS — 1993 NBA JAM HOLOGRAPHIC TRADING CARD ROSTER
// Zero youth PII: reads ONLY id, first, 1-letter lastInitial, and jersey number
// from data/roster.json. All heights display 5'0", 6th Grade.
// ============================================================================

const ACTION_POSES = [
  { id: "dunk", label: "DUNK", img: "assets/roster/jam-dunk.webp" },
  { id: "crossover", label: "DRIVE", img: "assets/roster/jam-crossover.webp" },
  { id: "jumper", label: "JUMPER", img: "assets/roster/jam-jumper.webp" }
];

const FOIL_THEMES = {
  prism: {
    stops: [
      ["0%", "#ffffff"],
      ["32%", "#bae6fd"],
      ["68%", "#38bdf8"],
      ["100%", "#0284c7"]
    ],
    extrude: "#07225c",
    rim: "#e0f2fe"
  },
  gold: {
    stops: [
      ["0%", "#fffbeb"],
      ["30%", "#fef08a"],
      ["64%", "#f59e0b"],
      ["100%", "#b45309"]
    ],
    extrude: "#5c2408",
    rim: "#fef9c3"
  },
  fire: {
    stops: [
      ["0%", "#fff7ed"],
      ["28%", "#fde047"],
      ["60%", "#f97316"],
      ["100%", "#dc2626"]
    ],
    extrude: "#69120c",
    rim: "#ffedd5"
  }
};

let allPlayers = [];
let visiblePlayers = [];
let activeId = null;
let sortMode = "number"; // "number" | "alpha"
let currentFoil = "prism"; // "prism" | "gold" | "fire"
let isFlipped = false;
let sfxEnabled = false;
let rouletteTimer = null;
let svgUid = 0;

const playerPoseMap = new Map();
const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

// ---------------------------------------------------------------------------
// ZERO-DEPENDENCY 16-BIT WEB AUDIO SYNTH SFX
// ---------------------------------------------------------------------------
let audioCtx = null;

function playSfx(type) {
  if (!sfxEnabled) return;
  try {
    const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextCtor) return;
    if (!audioCtx) audioCtx = new AudioContextCtor();
    if (audioCtx.state === "suspended") audioCtx.resume();

    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);

    if (type === "select") {
      osc.type = "square";
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(780, now + 0.065);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
      osc.start(now);
      osc.stop(now + 0.09);
    } else if (type === "flip") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.exponentialRampToValueAtTime(620, now + 0.09);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.start(now);
      osc.stop(now + 0.125);
    } else if (type === "tick") {
      osc.type = "square";
      osc.frequency.setValueAtTime(380, now);
      gain.gain.setValueAtTime(0.04, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
      osc.start(now);
      osc.stop(now + 0.045);
    } else if (type === "lock") {
      osc.type = "square";
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.setValueAtTime(660, now + 0.055);
      osc.frequency.setValueAtTime(880, now + 0.11);
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.start(now);
      osc.stop(now + 0.23);
    } else if (type === "foil") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.exponentialRampToValueAtTime(1040, now + 0.1);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.start(now);
      osc.stop(now + 0.14);
    }
  } catch {
    // Audio playback is optional
  }
}

// ---------------------------------------------------------------------------
// METALLIC BEVELED NBA JAM JERSEY NUMBER SVG
// ---------------------------------------------------------------------------
function renderMetallicNumberSVG(num, foilKey = currentFoil) {
  const uid = ++svgUid;
  const theme = FOIL_THEMES[foilKey] || FOIL_THEMES.prism;
  const gradId = `jamFoil_${foilKey}_${uid}`;
  const label = `#${num}`;
  const fontSize = label.length >= 3 ? 62 : 70;
  const stopsMarkup = theme.stops
    .map(([offset, color]) => `<stop offset="${offset}" stop-color="${color}" />`)
    .join("");

  return `
    <svg class="jam-num-svg" viewBox="0 0 170 96" role="img" aria-label="Jersey number ${escapeHTML(num)}" focusable="false">
      <defs>
        <linearGradient id="${gradId}" x1="0%" y1="0%" x2="0%" y2="100%">
          ${stopsMarkup}
        </linearGradient>
      </defs>
      <text
        x="85" y="74"
        text-anchor="middle"
        font-family="'Bungee', 'Oswald', sans-serif"
        font-size="${fontSize}"
        fill="#030814"
        stroke="#030814"
        stroke-width="14"
        stroke-linejoin="round"
        transform="translate(4, 6)"
      >${escapeHTML(label)}</text>
      <text
        x="85" y="74"
        text-anchor="middle"
        font-family="'Bungee', 'Oswald', sans-serif"
        font-size="${fontSize}"
        fill="${theme.extrude}"
        stroke="${theme.extrude}"
        stroke-width="10"
        stroke-linejoin="round"
        transform="translate(2, 3)"
      >${escapeHTML(label)}</text>
      <text
        x="85" y="74"
        text-anchor="middle"
        font-family="'Bungee', 'Oswald', sans-serif"
        font-size="${fontSize}"
        fill="none"
        stroke="#030814"
        stroke-width="9"
        stroke-linejoin="round"
      >${escapeHTML(label)}</text>
      <text
        x="85" y="74"
        text-anchor="middle"
        font-family="'Bungee', 'Oswald', sans-serif"
        font-size="${fontSize}"
        fill="url(#${gradId})"
        stroke="${theme.rim}"
        stroke-width="1.3"
        stroke-linejoin="round"
      >${escapeHTML(label)}</text>
    </svg>
  `;
}

// ---------------------------------------------------------------------------
// STATE HELPERS
// ---------------------------------------------------------------------------
function getSortedPlayers() {
  const copy = [...allPlayers];
  if (sortMode === "alpha") {
    copy.sort((a, b) => a.first.localeCompare(b.first) || Number(a.number) - Number(b.number));
  } else {
    copy.sort((a, b) => Number(a.number) - Number(b.number));
  }
  return copy;
}

function getActiveIndex() {
  const idx = visiblePlayers.findIndex((p) => p.id === activeId);
  return idx >= 0 ? idx : 0;
}

function getActivePlayer() {
  return visiblePlayers[getActiveIndex()] || visiblePlayers[0] || null;
}

function getPlayerCardSlot(player) {
  // Stable collector card number #01/11 .. #11/11 ordered by jersey number
  const byNum = [...allPlayers].sort((a, b) => Number(a.number) - Number(b.number));
  const pos = byNum.findIndex((p) => p.id === player.id) + 1;
  return String(pos).padStart(2, "0");
}

function getPoseObj(player) {
  const poseId = playerPoseMap.get(player.id) || ACTION_POSES[0].id;
  return ACTION_POSES.find((p) => p.id === poseId) || ACTION_POSES[0];
}

function triggerClass(el, cls) {
  if (!el || reducedMotionQuery.matches) return;
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}

// ---------------------------------------------------------------------------
// RENDERING
// ---------------------------------------------------------------------------
function renderCard(animate = false) {
  const player = getActivePlayer();
  if (!player) return;

  const pose = getPoseObj(player);
  const nameUpper = publicName(player).toUpperCase();
  const totalStr = String(allPlayers.length).padStart(2, "0");
  const cardNo = getPlayerCardSlot(player);
  const numPadded = String(player.number).padStart(3, "0");

  // Front face
  const actionImg = document.getElementById("heroActionImg");
  const editionEl = document.getElementById("heroEdition");
  const numberEl = document.getElementById("heroNumber");
  const nameEl = document.getElementById("heroPlayerName");

  if (actionImg) {
    actionImg.src = pose.img;
    actionImg.alt = `${publicName(player)} — ${pose.label} 16-bit action card`;
  }
  if (editionEl) editionEl.textContent = `2026–27 · #${cardNo}/${totalStr}`;
  if (numberEl) numberEl.innerHTML = renderMetallicNumberSVG(player.number, currentFoil);
  if (nameEl) nameEl.textContent = nameUpper;

  // Back face
  const backBadge = document.getElementById("backNumberBadge");
  const backName = document.getElementById("backPlayerName");
  const backSeries = document.getElementById("backSeriesText");
  const backSerial = document.getElementById("backSerialCode");
  const backPortrait = document.getElementById("backPortraitImg");

  if (backBadge) backBadge.textContent = `#${player.number}`;
  if (backName) backName.textContent = nameUpper;
  if (backSeries) backSeries.textContent = `SERIES 1 · CARD ${cardNo} OF ${totalStr}`;
  if (backSerial) backSerial.textContent = `AW-2627-${numPadded}`;
  if (backPortrait) backPortrait.alt = `${publicName(player)} — Alcott Wildcats portrait`;

  // Sync pose pill highlights
  document.querySelectorAll("[data-pose-btn]").forEach((btn) => {
    const active = btn.dataset.poseBtn === pose.id;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-pressed", active ? "true" : "false");
  });

  if (animate) {
    triggerClass(document.getElementById("cardStage"), "is-dealing");
  }
}

function renderGrid() {
  const grid = document.getElementById("rosterGrid");
  if (!grid) return;

  grid.innerHTML = visiblePlayers
    .map((p) => {
      const isSelected = p.id === activeId;
      const name = publicName(p);

      return `
        <button
          type="button"
          class="roster-tile"
          role="option"
          aria-selected="${isSelected ? "true" : "false"}"
          data-player-id="${escapeHTML(p.id)}"
        >
          <span class="roster-tile__media" aria-hidden="true">
            <img
              src="assets/roster/jam-portrait.webp"
              alt=""
              class="roster-tile__portrait"
              width="512"
              height="512"
              loading="lazy"
            >
          </span>
          <span class="roster-tile__body">
            <span class="roster-tile__name">${escapeHTML(name)}</span>
            <span class="roster-tile__band">
              <span class="roster-tile__num">#${escapeHTML(p.number)}</span>
            </span>
            <span class="roster-tile__meta">HT 5&prime;0&Prime; · 6TH GRADE</span>
          </span>
        </button>
      `;
    })
    .join("");
}

// ---------------------------------------------------------------------------
// INTERACTIONS
// ---------------------------------------------------------------------------
function setFlipped(next) {
  isFlipped = Boolean(next);
  const flipper = document.getElementById("cardFlipper");
  if (flipper) flipper.classList.toggle("is-flipped", isFlipped);
  playSfx("flip");
}

function selectPlayerById(id, { resetToFront = true, animate = true, silent = false } = {}) {
  if (!visiblePlayers.length) return;
  if (id === activeId && !rouletteTimer) {
    setFlipped(!isFlipped);
    return;
  }
  activeId = id;
  if (resetToFront && isFlipped) {
    isFlipped = false;
    document.getElementById("cardFlipper")?.classList.remove("is-flipped");
  }
  renderCard(animate);
  renderGrid();
  if (!silent) playSfx("select");
}

function stepPlayer(delta) {
  if (!visiblePlayers.length) return;
  stopRoulette();
  const nextIdx = (getActiveIndex() + delta + visiblePlayers.length) % visiblePlayers.length;
  selectPlayerById(visiblePlayers[nextIdx].id, { resetToFront: true, animate: true });
}

function setFoil(foilKey) {
  if (!FOIL_THEMES[foilKey]) return;
  currentFoil = foilKey;
  const stage = document.getElementById("cardStage");
  if (stage) stage.dataset.foil = foilKey;

  document.querySelectorAll("[data-foil-btn]").forEach((btn) => {
    const active = btn.dataset.foilBtn === foilKey;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-pressed", active ? "true" : "false");
  });

  renderCard(false);
  playSfx("foil");
}

function setPose(poseId) {
  const player = getActivePlayer();
  if (!player) return;
  playerPoseMap.set(player.id, poseId);
  if (isFlipped) {
    isFlipped = false;
    document.getElementById("cardFlipper")?.classList.remove("is-flipped");
  }
  renderCard(true);
  playSfx("select");
}

function setSort(mode) {
  sortMode = mode === "alpha" ? "alpha" : "number";
  visiblePlayers = getSortedPlayers();
  document.querySelectorAll("[data-sort]").forEach((btn) => {
    const active = btn.dataset.sort === sortMode;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-pressed", active ? "true" : "false");
  });
  renderGrid();
  playSfx("tick");
}

function stopRoulette() {
  if (rouletteTimer) {
    clearTimeout(rouletteTimer);
    rouletteTimer = null;
  }
}

function startRandomRoulette() {
  if (visiblePlayers.length < 2) return;
  stopRoulette();

  if (isFlipped) {
    isFlipped = false;
    document.getElementById("cardFlipper")?.classList.remove("is-flipped");
  }

  // Pick final target distinct from current player
  const pool = visiblePlayers.filter((p) => p.id !== activeId);
  const finalTarget = pool[Math.floor(Math.random() * pool.length)];

  if (reducedMotionQuery.matches) {
    selectPlayerById(finalTarget.id, { resetToFront: true, animate: false });
    return;
  }

  const stage = document.getElementById("cardStage");
  const totalSteps = 7;
  let step = 0;

  const tick = () => {
    step += 1;
    if (step < totalSteps) {
      const randPool = visiblePlayers.filter((p) => p.id !== activeId);
      const pick = randPool[Math.floor(Math.random() * randPool.length)];
      activeId = pick.id;
      renderCard(false);
      renderGrid();
      triggerClass(stage, "is-roulette");
      playSfx("tick");
      // Decelerate slightly from 70ms to 120ms (~650ms total)
      const delay = 68 + step * 9;
      rouletteTimer = setTimeout(tick, delay);
    } else {
      rouletteTimer = null;
      activeId = finalTarget.id;
      renderCard(true);
      renderGrid();
      playSfx("lock");
    }
  };

  tick();
}

// ---------------------------------------------------------------------------
// 3D POINTER TILT + HOLOGRAPHIC REFRACTOR (ResizeObserver Rect Caching)
// ---------------------------------------------------------------------------
function initHoloTilt() {
  const stage = document.getElementById("cardStage");
  if (!stage) return;

  let cachedRect = stage.getBoundingClientRect();
  const refreshRect = () => {
    cachedRect = stage.getBoundingClientRect();
  };

  if ("ResizeObserver" in window) {
    const ro = new ResizeObserver(refreshRect);
    ro.observe(stage);
  }
  window.addEventListener("scroll", refreshRect, { passive: true });
  window.addEventListener("resize", refreshRect, { passive: true });

  stage.addEventListener("pointerenter", () => {
    if (reducedMotionQuery.matches) return;
    refreshRect();
    stage.classList.add("is-hovering");
  });

  stage.addEventListener("pointermove", (e) => {
    if (reducedMotionQuery.matches || !cachedRect.width || !cachedRect.height) return;
    const px = Math.min(1, Math.max(0, (e.clientX - cachedRect.left) / cachedRect.width));
    const py = Math.min(1, Math.max(0, (e.clientY - cachedRect.top) / cachedRect.height));

    const maxTilt = 10;
    const ry = ((px - 0.5) * 2 * maxTilt).toFixed(2);
    const rx = ((0.5 - py) * 2 * maxTilt).toFixed(2);
    const angle = (100 + px * 65 + py * 25).toFixed(1);

    stage.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
    stage.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
    stage.style.setProperty("--rx", `${rx}deg`);
    stage.style.setProperty("--ry", `${ry}deg`);
    stage.style.setProperty("--holo-angle", `${angle}deg`);
  });

  stage.addEventListener("pointerleave", () => {
    stage.classList.remove("is-hovering");
    stage.style.setProperty("--mx", "50%");
    stage.style.setProperty("--my", "50%");
    stage.style.setProperty("--rx", "0deg");
    stage.style.setProperty("--ry", "0deg");
    stage.style.setProperty("--holo-angle", "118deg");
  });
}

// ---------------------------------------------------------------------------
// EVENT BINDING & INIT
// ---------------------------------------------------------------------------
function bindEvents() {
  const grid = document.getElementById("rosterGrid");
  const btnPrev = document.getElementById("btnPrev");
  const btnNext = document.getElementById("btnNext");
  const btnFlip = document.getElementById("btnFlip");
  const btnFlipBack = document.getElementById("btnFlipBack");
  const btnRandom = document.getElementById("btnRandom");
  const btnSfx = document.getElementById("btnSfx");
  const frontHit = document.getElementById("cardFrontHit");
  const backHit = document.getElementById("cardBackHit");

  grid?.addEventListener("click", (e) => {
    const tile = e.target.closest(".roster-tile");
    if (!tile) return;
    stopRoulette();
    selectPlayerById(tile.dataset.playerId);
  });

  btnPrev?.addEventListener("click", () => stepPlayer(-1));
  btnNext?.addEventListener("click", () => stepPlayer(1));
  btnFlip?.addEventListener("click", () => setFlipped(!isFlipped));
  btnFlipBack?.addEventListener("click", () => setFlipped(false));
  frontHit?.addEventListener("click", () => setFlipped(true));
  backHit?.addEventListener("click", () => setFlipped(false));
  btnRandom?.addEventListener("click", startRandomRoulette);

  btnSfx?.addEventListener("click", () => {
    sfxEnabled = !sfxEnabled;
    btnSfx.setAttribute("aria-pressed", sfxEnabled ? "true" : "false");
    const icon = btnSfx.querySelector("span[aria-hidden]");
    if (icon) icon.textContent = sfxEnabled ? "🔊" : "🔇";
    if (sfxEnabled) playSfx("foil");
  });

  document.querySelectorAll("[data-foil-btn]").forEach((btn) => {
    btn.addEventListener("click", () => setFoil(btn.dataset.foilBtn));
  });

  document.querySelectorAll("[data-pose-btn]").forEach((btn) => {
    btn.addEventListener("click", () => setPose(btn.dataset.poseBtn));
  });

  document.querySelectorAll("[data-sort]").forEach((btn) => {
    btn.addEventListener("click", () => setSort(btn.dataset.sort));
  });

  document.addEventListener("keydown", (e) => {
    const tag = e.target?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

    if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      e.preventDefault();
      stepPlayer(-1);
    } else if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      e.preventDefault();
      stepPlayer(1);
    } else if (e.key === "f" || e.key === "F") {
      e.preventDefault();
      setFlipped(!isFlipped);
    } else if (e.key === " " && tag !== "BUTTON" && tag !== "A") {
      e.preventDefault();
      setFlipped(!isFlipped);
    } else if (e.key === "r" || e.key === "R") {
      e.preventDefault();
      startRandomRoulette();
    }
  });
}

function preloadAssets() {
  ACTION_POSES.forEach((p) => {
    const img = new Image();
    img.src = p.img;
  });
  const portrait = new Image();
  portrait.src = "assets/roster/jam-portrait.webp";
}

async function initRoster() {
  preloadAssets();
  bindEvents();
  initHoloTilt();

  try {
    const data = await loadJSON("data/roster.json");
    allPlayers = [...(data.players || [])];
    visiblePlayers = getSortedPlayers();

    // Distribute all 3 action poses evenly across the 11 players by jersey-number order
    const byNum = [...allPlayers].sort((a, b) => Number(a.number) - Number(b.number));
    byNum.forEach((p, idx) => {
      playerPoseMap.set(p.id, ACTION_POSES[idx % ACTION_POSES.length].id);
    });

    const countEl = document.getElementById("rosterCount");
    if (countEl) countEl.textContent = `${allPlayers.length} PLAYERS`;

    activeId = visiblePlayers[0]?.id || null;
    renderCard(false);
    renderGrid();
  } catch (err) {
    console.error("Failed to load roster:", err);
    const nameEl = document.getElementById("heroPlayerName");
    if (nameEl) nameEl.textContent = "ROSTER UNAVAILABLE";
  }
}

document.addEventListener("DOMContentLoaded", initRoster);
