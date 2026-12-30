// ============================================================================
// ALCOTT WILDCATS — "ON FIRE" 90s ARCADE PIXEL FIRE (SHARED)
// A team is ON FIRE after 5 straight made field goals with no FG miss.
// The streak is derived from the play-by-play history, so UNDO and live
// Firestore updates always recompute it correctly. Free throws and manual
// score +/- adjustments never affect the streak.
// ============================================================================

const ON_FIRE_THRESHOLD = 5;

// Count consecutive made field goals (2PT/3PT) for a team since its last FG miss.
function computeFgStreak(history, teamKey) {
  if (!Array.isArray(history)) return 0;
  let streak = 0;
  for (let i = history.length - 1; i >= 0; i -= 1) {
    const h = history[i];
    if (!h || h.team !== teamKey || !h.deltas) continue;
    const d = h.deltas;
    if ((d.fgMiss || 0) > 0) break;
    if ((d.fg2m || 0) > 0 || (d.fg3m || 0) > 0) streak += 1;
  }
  return streak;
}

function isTeamOnFire(history, teamKey) {
  return computeFgStreak(history, teamKey) >= ON_FIRE_THRESHOLD;
}

// Classic 37-step arcade fire palette (transparent -> deep red -> orange -> yellow -> white)
const FIRE_PALETTE = [
  [7, 7, 7], [31, 7, 7], [47, 15, 7], [71, 15, 7], [87, 23, 7], [103, 31, 7],
  [119, 31, 7], [143, 39, 7], [159, 47, 7], [175, 63, 7], [191, 71, 7], [199, 71, 7],
  [223, 79, 7], [223, 87, 7], [223, 87, 7], [215, 95, 7], [215, 95, 7], [215, 103, 15],
  [207, 111, 15], [207, 119, 15], [207, 127, 15], [207, 135, 23], [199, 135, 23],
  [199, 143, 23], [199, 151, 31], [191, 159, 31], [191, 159, 31], [191, 167, 39],
  [191, 167, 39], [191, 175, 47], [183, 175, 47], [183, 183, 47], [183, 183, 55],
  [207, 207, 111], [223, 223, 159], [239, 239, 199], [255, 255, 255]
];
const FIRE_MAX = FIRE_PALETTE.length - 1;
const prefersReducedFire =
  typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

class PixelFire {
  constructor(canvas, { cols = 54, rows = 40, decay = 1.65 } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.cols = cols;
    this.rows = rows;
    this.decay = decay;
    canvas.width = cols;
    canvas.height = rows;
    this.pixels = new Uint8Array(cols * rows);
    this.image = this.ctx.createImageData(cols, rows);
    this.tick = 0;
    this.running = false;
    this.lastTs = 0;
    this.raf = 0;
    this.ignite();
  }

  // Modulated multi-peak emitter with 2-3 tall hero tongues and deep troughs
  ignite() {
    const base = (this.rows - 1) * this.cols;
    const t = this.tick * 0.2;
    for (let x = 0; x < this.cols; x += 1) {
      const nx = x / this.cols;
      const wave1 = Math.sin(nx * Math.PI * 10 + t) * 0.5 + 0.5;
      const wave2 = Math.sin(nx * Math.PI * 16 - t * 1.4) * 0.5 + 0.5;
      // Two tall hero flame peaks that sway smoothly across the tile
      const hero1 = Math.exp(-Math.pow((nx - (0.28 + Math.sin(t * 0.45) * 0.1)), 2) / 0.008);
      const hero2 = Math.exp(-Math.pow((nx - (0.72 + Math.cos(t * 0.38) * 0.1)), 2) / 0.008);
      const peak = Math.pow(wave1 * 0.62 + wave2 * 0.38, 1.65);
      const heat = Math.min(1, Math.max(peak, (hero1 + hero2) * 1.05) + Math.random() * 0.22);
      this.pixels[base + x] = heat > 0.32 ? Math.round(FIRE_MAX * (0.48 + heat * 0.52)) : Math.round(FIRE_MAX * 0.18);
    }
  }

  step() {
    const { cols, rows, pixels } = this;
    this.tick += 1;
    this.ignite();
    for (let x = 0; x < cols; x += 1) {
      for (let y = 1; y < rows; y += 1) {
        const src = y * cols + x;
        const p = pixels[src];
        if (p === 0) {
          pixels[src - cols] = 0;
          continue;
        }
        const drift = Math.floor(Math.random() * 3) - 1;
        const nx = Math.min(cols - 1, Math.max(0, x + drift));
        // Hot peak cores cool slower so tall tongues reach the top; troughs cool fast
        let loss;
        if (p >= FIRE_MAX * 0.62) {
          loss = Math.random() < 0.48 ? 0 : 1;
        } else if (p >= FIRE_MAX * 0.35) {
          loss = Math.random() < 0.72 ? 1 : 2;
        } else {
          loss = Math.random() < 0.45 ? 1 : 2;
        }
        pixels[(y - 1) * cols + nx] = Math.max(0, p - loss);
      }
    }
  }

  draw() {
    const data = this.image.data;
    for (let i = 0; i < this.pixels.length; i += 1) {
      const idx = this.pixels[i];
      const c = FIRE_PALETTE[idx];
      const o = i * 4;
      data[o] = c[0];
      data[o + 1] = c[1];
      data[o + 2] = c[2];
      data[o + 3] = idx < 5 ? 0 : Math.min(255, (idx - 3) * 12);
    }
    this.ctx.putImageData(this.image, 0, 0);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.ignite();
    // Pre-warm so flames are already at full height the instant the team catches fire
    for (let i = 0; i < this.rows; i += 1) this.step();
    this.draw();
    if (prefersReducedFire) return;
    const loop = (ts) => {
      if (!this.running) return;
      if (ts - this.lastTs >= 33) {
        this.lastTs = ts;
        this.step();
        this.draw();
      }
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.pixels.fill(0);
    this.ctx.clearRect(0, 0, this.cols, this.rows);
  }
}

// Toggle the ON FIRE treatment on any team container element.
function setTeamOnFire(el, on, { badgeText = "ON FIRE!" } = {}) {
  if (!el) return false;
  const was = el.classList.contains("is-on-fire");
  if (on === was) return false;

  if (on) {
    let canvas = el.querySelector(":scope > .fire-canvas");
    if (!canvas) {
      canvas = document.createElement("canvas");
      canvas.className = "fire-canvas";
      canvas.setAttribute("aria-hidden", "true");
      el.prepend(canvas);
    }
    let badge = el.querySelector(":scope > .fire-badge");
    if (!badge) {
      badge = document.createElement("span");
      badge.className = "fire-badge";
      badge.textContent = badgeText;
      el.appendChild(badge);
    }
    if (!el._pixelFire) el._pixelFire = new PixelFire(canvas);
    el.classList.add("is-on-fire");
    el._pixelFire.start();
  } else {
    el.classList.remove("is-on-fire");
    if (el._pixelFire) el._pixelFire.stop();
  }
  return true;
}
