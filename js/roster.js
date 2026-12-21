// ============================================================================
// ALCOTT WILDCATS — 1993 NBA JAM HOLOGRAPHIC TRADING CARD ROSTER (V5)
// 6 Action Poses · Cloth-Fold Pixel Jersey Number Shader · Burning ON FIRE
// Zero youth PII: reads ONLY id, first, 1-letter lastInitial, and jersey number
// from data/roster.json. All heights display 5'0", 6th Grade.
// ============================================================================

const ACTION_POSES = [
  {
    id: "dunk",
    label: "DUNK",
    img: "assets/roster/jam-dunk.webp",
    chest: { cx: 0.498, cy: 0.506, rot: 7, scaleX: 0.88, blockScale: 1.0 }
  },
  {
    id: "crossover",
    label: "DRIVE",
    img: "assets/roster/jam-crossover.webp",
    chest: { cx: 0.514, cy: 0.484, rot: 5, scaleX: 0.96, blockScale: 1.1 }
  },
  {
    id: "jumper",
    label: "JUMPER",
    img: "assets/roster/jam-jumper.webp",
    chest: { cx: 0.516, cy: 0.478, rot: -4, scaleX: 0.78, blockScale: 0.96 }
  },
  {
    id: "layup",
    label: "LAYUP",
    img: "assets/roster/jam-layup.webp",
    chest: { cx: 0.488, cy: 0.474, rot: -3, scaleX: 0.86, blockScale: 1.02 }
  },
  {
    id: "pass",
    label: "PASS",
    img: "assets/roster/jam-pass.webp",
    chest: { cx: 0.598, cy: 0.464, rot: 5, scaleX: 0.94, blockScale: 1.12 }
  },
  {
    id: "spin",
    label: "SPIN",
    img: "assets/roster/jam-spin.webp",
    chest: { cx: 0.51, cy: 0.594, rot: 0, scaleX: 1.0, blockScale: 1.24 }
  }
];

const PORTRAIT_SPEC = {
  img: "assets/roster/jam-portrait.webp",
  chest: { cx: 0.5, cy: 0.905, rot: 0, scaleX: 1.0, blockScale: 1.35 }
};

// 6x9 Athletic Varsity Block Pixel Numerals (matches ALCOTT lettering)
const PIXEL_DIGITS = {
  "0": [
    ".XXXX.",
    "XX..XX",
    "XX..XX",
    "XX..XX",
    "XX..XX",
    "XX..XX",
    "XX..XX",
    "XX..XX",
    ".XXXX."
  ],
  "1": [
    "..XX..",
    ".XXX..",
    "XXXX..",
    "..XX..",
    "..XX..",
    "..XX..",
    "..XX..",
    "..XX..",
    "XXXXXX"
  ],
  "2": [
    ".XXXX.",
    "XX..XX",
    "....XX",
    "...XX.",
    "..XX..",
    ".XX...",
    "XX....",
    "XX..XX",
    "XXXXXX"
  ],
  "3": [
    ".XXXX.",
    "XX..XX",
    "....XX",
    "..XXX.",
    "....XX",
    "....XX",
    "....XX",
    "XX..XX",
    ".XXXX."
  ],
  "4": [
    "...XX.",
    "..XXX.",
    ".XXXX.",
    "XX.XX.",
    "XX.XX.",
    "XXXXXX",
    "...XX.",
    "...XX.",
    "...XX."
  ],
  "5": [
    "XXXXXX",
    "XX....",
    "XX....",
    "XXXXX.",
    "....XX",
    "....XX",
    "....XX",
    "XX..XX",
    ".XXXX."
  ],
  "6": [
    ".XXXX.",
    "XX..XX",
    "XX....",
    "XXXXX.",
    "XX..XX",
    "XX..XX",
    "XX..XX",
    "XX..XX",
    ".XXXX."
  ],
  "7": [
    "XXXXXX",
    "XX..XX",
    "....XX",
    "...XX.",
    "..XX..",
    "..XX..",
    "..XX..",
    "..XX..",
    "..XX.."
  ],
  "8": [
    ".XXXX.",
    "XX..XX",
    "XX..XX",
    ".XXXX.",
    "XX..XX",
    "XX..XX",
    "XX..XX",
    "XX..XX",
    ".XXXX."
  ],
  "9": [
    ".XXXX.",
    "XX..XX",
    "XX..XX",
    "XX..XX",
    ".XXXXX",
    "....XX",
    "....XX",
    "XX..XX",
    ".XXXX."
  ]
};

let allPlayers = [];
let visiblePlayers = [];
let activeId = null;
let sortMode = "number"; // "number" | "alpha"
let isOnFire = false;
let isFlipped = false;
let sfxEnabled = false;
let rouletteTimer = null;
let svgUid = 0;

const playerPoseMap = new Map();
const imageCache = new Map();
const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

// ---------------------------------------------------------------------------
// ZERO-DEPENDENCY 16-BIT WEB AUDIO SYNTH SFX (including Fire Whoosh!)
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

    if (type === "fire") {
      // Filtered noise ignition whoosh + rising synth roar
      const dur = 0.34;
      const sampleRate = audioCtx.sampleRate;
      const buf = audioCtx.createBuffer(1, Math.floor(sampleRate * dur), sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
      }
      const noise = audioCtx.createBufferSource();
      noise.buffer = buf;

      const filter = audioCtx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(240, now);
      filter.frequency.exponentialRampToValueAtTime(1450, now + 0.16);
      filter.frequency.exponentialRampToValueAtTime(420, now + dur);
      filter.Q.value = 1.4;

      const gain = audioCtx.createGain();
      gain.gain.setValueAtTime(0.01, now);
      gain.gain.linearRampToValueAtTime(0.2, now + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(audioCtx.destination);
      noise.start(now);
      noise.stop(now + dur);
      return;
    }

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
    }
  } catch {
    // Audio playback is optional
  }
}

// ---------------------------------------------------------------------------
// CLOTH-FOLD LUMINANCE & DISPLACEMENT PIXEL JERSEY NUMBER COMPOSITOR
// Composites each player's jersey number directly into the raster pixel grid
// on the same layer as ALCOTT (zero floating HTML/SVG overlays on the jersey).
// ---------------------------------------------------------------------------
function loadImageCached(src) {
  if (imageCache.has(src)) return imageCache.get(src);
  const promise = new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
  imageCache.set(src, promise);
  return promise;
}

function buildNumberGlyphGrid(numStr) {
  const digits = String(numStr).split("");
  const gap = 1;
  const gw = 6;
  const gh = 9;
  const totalW = digits.length * gw + (digits.length - 1) * gap;
  const pad = 1;
  const W = totalW + pad * 2;
  const H = gh + pad * 2;

  // 0 = empty, 1 = dark-navy outline, 2 = white athletic fill
  const grid = new Uint8Array(W * H);

  digits.forEach((ch, di) => {
    const rows = PIXEL_DIGITS[ch];
    if (!rows) return;
    const ox = pad + di * (gw + gap);
    for (let r = 0; r < gh; r++) {
      for (let c = 0; c < gw; c++) {
        if (rows[r][c] === "X") {
          grid[(pad + r) * W + (ox + c)] = 2;
        }
      }
    }
  });

  // 1px dark-navy outline around all 8 neighbors
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (grid[y * W + x] !== 0) continue;
      let touch = false;
      for (let dy = -1; dy <= 1 && !touch; dy++) {
        for (let dx = -1; dx <= 1 && !touch; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx >= 0 && nx < W && ny >= 0 && ny < H && grid[ny * W + nx] === 2) {
            touch = true;
          }
        }
      }
      if (touch) grid[y * W + x] = 1;
    }
  }

  return { grid, W, H };
}

/**
 * Draws the base pixel-art image onto `canvas` and composites `jerseyNumber`
 * directly into the coarse pixel grid with cloth-fold luminance & displacement.
 */
async function renderClothBakedCanvas(canvas, imgSrc, chestSpec, jerseyNumber, coarseW, coarseH) {
  if (!canvas) return;
  let img;
  try {
    img = await loadImageCached(imgSrc);
  } catch {
    return;
  }

  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const cw = canvas.width;
  const ch = canvas.height;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, cw, ch);
  ctx.drawImage(img, 0, 0, cw, ch);

  // Sample underlying cloth luminance on coarse art-pixel grid (e.g., 180x240 or 116x116)
  const off = document.createElement("canvas");
  off.width = coarseW;
  off.height = coarseH;
  const octx = off.getContext("2d", { willReadFrequently: true });
  octx.imageSmoothingEnabled = true;
  octx.drawImage(img, 0, 0, coarseW, coarseH);
  const coarseData = octx.getImageData(0, 0, coarseW, coarseH).data;

  const { grid, W, H } = buildNumberGlyphGrid(jerseyNumber);
  const blockW = cw / coarseW; // 4px for 720/180, 5px for 580/116
  const blockH = ch / coarseH;

  const centerX = chestSpec.cx * coarseW;
  const centerY = chestSpec.cy * coarseH;
  const rad = (chestSpec.rot * Math.PI) / 180;
  const cosR = Math.cos(rad);
  const sinR = Math.sin(rad);
  const sx = chestSpec.scaleX * chestSpec.blockScale;
  const sy = chestSpec.blockScale;

  // Compute mean royal-blue chest luminance in local chest patch
  let blueLumSum = 0;
  let blueCount = 0;
  const sampleRadX = Math.max(8, Math.round((W * sx) * 0.65));
  const sampleRadY = Math.max(6, Math.round((H * sy) * 0.65));
  for (let py = Math.max(0, Math.floor(centerY - sampleRadY)); py < Math.min(coarseH, Math.ceil(centerY + sampleRadY)); py++) {
    for (let px = Math.max(0, Math.floor(centerX - sampleRadX)); px < Math.min(coarseW, Math.ceil(centerX + sampleRadX)); px++) {
      const idx = (py * coarseW + px) * 4;
      const r = coarseData[idx];
      const g = coarseData[idx + 1];
      const b = coarseData[idx + 2];
      if (b > 95 && b - r > 35 && r < 95) {
        blueLumSum += 0.299 * r + 0.587 * g + 0.114 * b;
        blueCount++;
      }
    }
  }
  const meanBlueLum = blueCount > 0 ? blueLumSum / blueCount : 72;

  // Compute bounding box in coarse pixels around the transformed glyph
  const halfW = (W * sx) / 2 + 3;
  const halfH = (H * sy) / 2 + 3;
  const minX = Math.max(0, Math.floor(centerX - halfW - 2));
  const maxX = Math.min(coarseW - 1, Math.ceil(centerX + halfW + 2));
  const minY = Math.max(0, Math.floor(centerY - halfH - 2));
  const maxY = Math.min(coarseH - 1, Math.ceil(centerY + halfH + 2));

  // Rasterize into coarse art-pixel blocks directly onto main canvas
  for (let cy = minY; cy <= maxY; cy++) {
    for (let cx = minX; cx <= maxX; cx++) {
      const idx = (cy * coarseW + cx) * 4;
      const br = coarseData[idx];
      const bg = coarseData[idx + 1];
      const bb = coarseData[idx + 2];

      // Compute cloth luminance ratio & subtle vertical fold displacement
      const pixelLum = 0.299 * br + 0.587 * bg + 0.114 * bb;
      const lumRatio = Math.min(1.28, Math.max(0.62, pixelLum / meanBlueLum));
      const foldDy = Math.round((1 - lumRatio) * 1.6);

      // Inverse-map coarse pixel (cx, cy - foldDy) back into glyph grid space
      const dx = cx - centerX;
      const dy = cy - foldDy - centerY;
      const rx = (dx * cosR + dy * sinR) / sx + W / 2;
      const ry = (-dx * sinR + dy * cosR) / sy + H / 2;

      const gx = Math.floor(rx);
      const gy = Math.floor(ry);
      if (gx < 0 || gx >= W || gy < 0 || gy >= H) continue;

      const cell = grid[gy * W + gx];
      if (cell === 0) continue;

      // Only paint onto blue/dark-blue jersey cloth so arms/sleeves naturally occlude if overlapping
      const isJerseyCloth = (bb > 60 && bb - br > 18 && br < 115) || (br < 42 && bg < 58 && bb < 105);
      if (!isJerseyCloth) continue;

      if (cell === 2) {
        // White athletic numeral shaded by cloth fold luminance (creases blend toward #8eb0dc)
        const creaseT = Math.max(0, Math.min(1, (1.06 - lumRatio) * 1.55));
        const r = Math.round(244 * (1 - creaseT) + 142 * creaseT);
        const g = Math.round(248 * (1 - creaseT) + 176 * creaseT);
        const b = Math.round(255 * (1 - creaseT) + 220 * creaseT);
        ctx.fillStyle = `rgb(${r},${g},${b})`;
      } else {
        // 1px dark-navy pixel outline matching ALCOTT
        const darkT = Math.min(1.15, Math.max(0.7, lumRatio));
        const r = Math.round(8 * darkT);
        const g = Math.round(30 * darkT);
        const b = Math.round(74 * darkT);
        ctx.fillStyle = `rgb(${r},${g},${b})`;
      }

      ctx.fillRect(
        Math.round(cx * blockW),
        Math.round(cy * blockH),
        Math.ceil(blockW),
        Math.ceil(blockH)
      );
    }
  }
}

// ---------------------------------------------------------------------------
// STEPPED ~15FPS 16-BIT PIXEL-ART FIRE, SMOKE & EMBERS SIMULATION (ON FIRE!)
// ---------------------------------------------------------------------------
let fireRafId = null;
let fireLastTick = 0;
const FIRE_W = 110;
const FIRE_H = 154;
const fireHeat = new Float32Array(FIRE_W * FIRE_H);
const embers = [];
const smokePuffs = [];

function resetFireSim() {
  fireHeat.fill(0);
  embers.length = 0;
  smokePuffs.length = 0;
}

let fireTickCount = 0;

function ridgeYForX(x) {
  // Tucked cleanly behind .card-front__plate top diagonal edge (~86% left -> ~80% right) so ZERO gap ever appears
  return Math.floor(FIRE_H * (0.86 - 0.06 * (x / FIRE_W)));
}

function stepFireSim() {
  fireTickCount += 1;

  // 1. Anchor fire bed deep behind .card-front__plate (from y = 92% up to ridgeY) so flames erupt seamlessly from the nameplate!
  const floorY = Math.floor(FIRE_H * 0.92);
  for (let x = 1; x < FIRE_W - 1; x++) {
    const ry = ridgeYForX(x);
    const edgeDist = Math.min(x, FIRE_W - 1 - x);
    // Sculpted flickering tongues in the center (no solid flat yellow brick), roaring hotter on left/right flanks
    const wave = 0.5 + 0.5 * Math.sin(x * 0.42 + fireTickCount * 0.45) * Math.cos(x * 0.19 - fireTickCount * 0.25);
    const baseHeat = edgeDist < 22
      ? 0.84 + Math.random() * 0.24
      : 0.48 + wave * 0.32 + Math.random() * 0.22;

    for (let yy = ry; yy <= floorY; yy++) {
      fireHeat[yy * FIRE_W + x] = Math.max(fireHeat[yy * FIRE_W + x], baseHeat);
    }
  }

  // Roaring left & right flank flame tongues licking up the card borders (from 34% down to ridge)
  for (let y = Math.floor(FIRE_H * 0.34); y < floorY; y++) {
    const heightRatio = (y - FIRE_H * 0.34) / (floorY - FIRE_H * 0.34);
    const sideHeat = (0.42 + heightRatio * 0.58) * (0.62 + Math.random() * 0.46);
    for (let dx = 0; dx < 4; dx++) {
      const falloff = 1 - dx * 0.18;
      fireHeat[y * FIRE_W + (1 + dx)] = Math.max(fireHeat[y * FIRE_W + (1 + dx)], sideHeat * falloff);
      fireHeat[y * FIRE_W + (FIRE_W - 2 - dx)] = Math.max(fireHeat[y * FIRE_W + (FIRE_W - 2 - dx)], sideHeat * falloff);
    }
  }

  // 2. Propagate heat upward: lower sculpted tongues in center (8-16px above ridge), taller 28-42px tongues on flanks
  for (let y = 1; y < floorY; y++) {
    for (let x = 1; x < FIRE_W - 1; x++) {
      const ry = ridgeYForX(x);
      if (y > ry) continue;

      const below = fireHeat[(y + 1) * FIRE_W + x];
      const belowL = fireHeat[(y + 1) * FIRE_W + (x - 1)];
      const belowR = fireHeat[(y + 1) * FIRE_W + (x + 1)];
      const below2 = y + 2 < FIRE_H ? fireHeat[(y + 2) * FIRE_W + x] : below;

      const edgeDist = Math.min(x, FIRE_W - 1 - x);
      const aboveRidge = ry - y;
      let decay;
      if (edgeDist <= 18) {
        // Tall dramatic flank flames (28-42 coarse px)
        decay = 0.018 + Math.random() * 0.024;
      } else if (edgeDist <= 28) {
        // Transition shoulder
        decay = 0.032 + Math.random() * 0.032;
      } else if (aboveRidge > 15) {
        // Fast center cutoff so player waist/chest/face stay 100% clear
        decay = 0.095 + Math.random() * 0.05;
      } else {
        // Sculpted orange/red flickering tongues (8-16 coarse px above nameplate)
        decay = 0.044 + Math.random() * 0.042;
      }

      const avg = below * 0.42 + belowL * 0.22 + belowR * 0.22 + below2 * 0.14 - decay;
      fireHeat[y * FIRE_W + x] = avg > 0 ? avg : 0;
    }
  }

  // 3. Spawn & update visible billowing dark-ash / charcoal-gray pixel smoke plumes rising above the flames
  if (smokePuffs.length < 36 && Math.random() < 0.78) {
    const side = Math.random() < 0.5 ? 0 : 1;
    const sx = side === 0 ? 4 + Math.random() * 24 : FIRE_W - 28 + Math.random() * 24;
    smokePuffs.push({
      x: sx,
      y: FIRE_H * (0.4 + Math.random() * 0.34),
      vx: (side === 0 ? 0.1 : -0.1) + (Math.random() - 0.5) * 0.35,
      vy: -(0.55 + Math.random() * 0.65),
      r: 3 + Math.floor(Math.random() * 4),
      life: 1.0
    });
  }
  for (let i = smokePuffs.length - 1; i >= 0; i--) {
    const s = smokePuffs[i];
    s.x += s.vx + Math.sin(s.y * 0.14) * 0.18;
    s.y += s.vy;
    s.life -= 0.028;
    if (s.life <= 0 || s.y < 6) smokePuffs.splice(i, 1);
  }

  // 4. Spawn & update bright rising pixel embers drifting up into the arena
  if (embers.length < 46 && Math.random() < 0.85) {
    const onEdge = Math.random() < 0.55;
    const ex = onEdge
      ? (Math.random() < 0.5 ? 3 + Math.random() * 20 : FIRE_W - 23 + Math.random() * 20)
      : 12 + Math.random() * (FIRE_W - 24);
    const ey = ridgeYForX(Math.floor(ex)) - Math.random() * 14;
    embers.push({
      x: ex,
      y: ey,
      vx: (Math.random() - 0.5) * 0.72,
      vy: -(1.1 + Math.random() * 1.45),
      life: 1.0,
      hot: Math.random() < 0.55,
      size: Math.random() < 0.25 ? 2 : 1
    });
  }
  for (let i = embers.length - 1; i >= 0; i--) {
    const e = embers[i];
    e.x += e.vx + Math.sin(e.y * 0.2) * 0.28;
    e.y += e.vy;
    e.life -= 0.025;
    if (e.life <= 0 || e.y < 4) embers.splice(i, 1);
  }
}

function drawFireCanvas() {
  const canvas = document.getElementById("fireCanvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, FIRE_W, FIRE_H);

  // 1. Draw visible dark-ash / charcoal-amber pixel smoke plumes (behind flames)
  smokePuffs.forEach((s) => {
    const coreAlpha = Math.max(0, s.life * 0.62);
    const rimAlpha = Math.max(0, s.life * 0.42);
    const ix = Math.round(s.x);
    const iy = Math.round(s.y);
    const r2 = s.r * s.r;
    const innerR2 = (s.r - 1.4) * (s.r - 1.4);
    for (let dy = -s.r; dy <= s.r; dy++) {
      for (let dx = -s.r; dx <= s.r; dx++) {
        const d2 = dx * dx + dy * dy;
        if (d2 > r2) continue;
        if (d2 <= innerR2) {
          ctx.fillStyle = `rgba(28, 24, 30, ${coreAlpha.toFixed(2)})`;
          ctx.fillRect(ix + dx, iy + dy, 1, 1);
        } else if (((ix + dx + iy + dy) & 1) === 0) {
          ctx.fillStyle = `rgba(110, 88, 76, ${rimAlpha.toFixed(2)})`;
          ctx.fillRect(ix + dx, iy + dy, 1, 1);
        }
      }
    }
  });

  // 2. Draw rich orange/red/gold dithered 16-bit pixel flames
  const imgData = ctx.getImageData(0, 0, FIRE_W, FIRE_H);
  const d = imgData.data;

  for (let y = 0; y < FIRE_H; y++) {
    for (let x = 0; x < FIRE_W; x++) {
      const h = fireHeat[y * FIRE_W + x];
      if (h < 0.14) continue;

      let r, g, b, a;
      if (h > 0.86) {
        r = 254; g = 240; b = 138; a = 245; // #fef08a white-hot core tips
      } else if (h > 0.68) {
        r = 250; g = 204; b = 21; a = 235; // #facc15 bright gold
      } else if (h > 0.46) {
        r = 249; g = 115; b = 22; a = 222; // #f97316 rich arcade orange
      } else if (h > 0.26) {
        r = 220; g = 38; b = 38; a = 195; // #dc2626 vivid crimson
      } else {
        // Checkerboard dithered red-ember outer tips
        if (((x + y) & 1) !== 0) continue;
        r = 153; g = 27; b = 27; a = 150;
      }

      const i = (y * FIRE_W + x) * 4;
      d[i] = r;
      d[i + 1] = g;
      d[i + 2] = b;
      d[i + 3] = Math.max(d[i + 3], a);
    }
  }
  ctx.putImageData(imgData, 0, 0);

  // 3. Draw glowing pixel embers on top
  embers.forEach((e) => {
    const alpha = Math.min(1, e.life * 1.25);
    ctx.fillStyle = e.hot
      ? `rgba(254, 240, 138, ${alpha.toFixed(2)})`
      : `rgba(249, 115, 22, ${alpha.toFixed(2)})`;
    ctx.fillRect(Math.round(e.x), Math.round(e.y), e.size || 1, e.size || 1);
  });
}

function fireLoop(ts) {
  if (!isOnFire) return;
  if (ts - fireLastTick >= 66) {
    fireLastTick = ts;
    stepFireSim();
    drawFireCanvas();
  }
  fireRafId = requestAnimationFrame(fireLoop);
}

function setOnFire(next) {
  isOnFire = Boolean(next);
  const stage = document.getElementById("cardStage");
  const btn = document.getElementById("btnOnFire");
  if (stage) stage.dataset.onFire = isOnFire ? "true" : "false";
  if (btn) btn.setAttribute("aria-pressed", isOnFire ? "true" : "false");

  if (fireRafId) {
    cancelAnimationFrame(fireRafId);
    fireRafId = null;
  }

  if (isOnFire) {
    resetFireSim();
    // Warm up 18 frames so tall flames & billowing smoke erupt immediately
    for (let i = 0; i < 18; i++) stepFireSim();
    drawFireCanvas();
    if (!reducedMotionQuery.matches) {
      fireLastTick = performance.now();
      fireRafId = requestAnimationFrame(fireLoop);
    }
    playSfx("fire");
  } else {
    const canvas = document.getElementById("fireCanvas");
    if (canvas) canvas.getContext("2d").clearRect(0, 0, FIRE_W, FIRE_H);
    playSfx("tick");
  }

  renderCard(false);
}

// ---------------------------------------------------------------------------
// METALLIC BEVELED NBA JAM JERSEY NUMBER SVG (Bottom Nameplate)
// ---------------------------------------------------------------------------
function renderMetallicNumberSVG(num, fiery = isOnFire) {
  const uid = ++svgUid;
  const gradId = `jamNum_${fiery ? "fire" : "blue"}_${uid}`;
  const label = `#${num}`;
  const fontSize = label.length >= 3 ? 62 : 70;

  const stops = fiery
    ? [
        ["0%", "#fff7ed"],
        ["28%", "#fde047"],
        ["60%", "#f97316"],
        ["100%", "#dc2626"]
      ]
    : [
        ["0%", "#ffffff"],
        ["32%", "#bae6fd"],
        ["68%", "#38bdf8"],
        ["100%", "#0284c7"]
      ];
  const extrude = fiery ? "#69120c" : "#07225c";
  const rim = fiery ? "#ffedd5" : "#e0f2fe";
  const stopsMarkup = stops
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
        fill="${extrude}"
        stroke="${extrude}"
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
        stroke="${rim}"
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

  // Front face raster canvas with cloth-baked jersey number
  const actionCanvas = document.getElementById("heroActionCanvas");
  if (actionCanvas) {
    actionCanvas.setAttribute("aria-label", `${publicName(player)} #${player.number} — ${pose.label} 16-bit action card`);
    renderClothBakedCanvas(actionCanvas, pose.img, pose.chest, player.number, 180, 240);
  }

  const editionEl = document.getElementById("heroEdition");
  const numberEl = document.getElementById("heroNumber");
  const nameEl = document.getElementById("heroPlayerName");

  if (editionEl) editionEl.textContent = `2026–27 · #${cardNo}/${totalStr}`;
  if (numberEl) numberEl.innerHTML = renderMetallicNumberSVG(player.number, isOnFire);
  if (nameEl) nameEl.textContent = nameUpper;

  // Back face raster canvas with cloth-baked jersey number on chunky 16-bit portrait
  const backCanvas = document.getElementById("backPortraitCanvas");
  if (backCanvas) {
    backCanvas.setAttribute("aria-label", `${publicName(player)} #${player.number} — Alcott Wildcats pixel-art portrait`);
    renderClothBakedCanvas(backCanvas, PORTRAIT_SPEC.img, PORTRAIT_SPEC.chest, player.number, 116, 116);
  }

  const backBadge = document.getElementById("backNumberBadge");
  const backName = document.getElementById("backPlayerName");
  if (backBadge) backBadge.textContent = `#${player.number}`;
  if (backName) backName.textContent = nameUpper;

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
              width="580"
              height="580"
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
  const btnOnFire = document.getElementById("btnOnFire");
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
  btnOnFire?.addEventListener("click", () => setOnFire(!isOnFire));

  btnSfx?.addEventListener("click", () => {
    sfxEnabled = !sfxEnabled;
    btnSfx.setAttribute("aria-pressed", sfxEnabled ? "true" : "false");
    const icon = btnSfx.querySelector("span[aria-hidden]");
    if (icon) icon.textContent = sfxEnabled ? "🔊" : "🔇";
    if (sfxEnabled) playSfx("select");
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
  ACTION_POSES.forEach((p) => loadImageCached(p.img).catch(() => {}));
  loadImageCached(PORTRAIT_SPEC.img).catch(() => {});
}

async function initRoster() {
  preloadAssets();
  bindEvents();
  initHoloTilt();

  try {
    const data = await loadJSON("data/roster.json");
    allPlayers = [...(data.players || [])];
    visiblePlayers = getSortedPlayers();

    // Distribute all 6 action poses across all 11 players by jersey-number order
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
