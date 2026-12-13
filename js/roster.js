// ============================================================================
// ALCOTT WILDCATS — PUBLIC ROSTER & 3D LOCKER ROOM CONTROLLER
// Youth-safe public display names (First + Last Initial), zero individual stats,
// full 2K-style 3D gear customization saved per player in localStorage.
// ============================================================================

import { Player3DStage } from "./player3d.js";
import {
  JERSEYS,
  SHORTS,
  KICKS,
  SOCKS,
  HEADGEAR,
  ARM_SLEEVES,
  LEG_GEAR,
  ACCENT_COLORS,
  BALL_MODES,
  SKIN_TONES,
  HAIR_STYLES,
  HAIR_COLORS,
  getPlayerFit,
  savePlayerFit,
  clearPlayerFit,
  getDefaultFit,
  randomFit
} from "./player-gear.js";

const state = {
  roster: [],
  index: 0,
  tab: "kit",
  fit: null,
  stage: null
};

document.addEventListener("DOMContentLoaded", async () => {
  const data = await loadJSON("data/roster.json");
  state.roster = data.players;
  document.getElementById("squadCount").textContent = String(state.roster.length);

  // Support optional ?player=slug deep link
  const slug = new URLSearchParams(location.search).get("player");
  const found = state.roster.findIndex((p) => p.id === slug);
  state.index = found >= 0 ? found : 0;

  // Boot 3D WebGL stage
  const container = document.getElementById("player3dContainer");
  try {
    state.stage = new Player3DStage(container, {
      siteRoot: "",
      onInteract: () => {
        document.getElementById("dragHint")?.classList.add("is-faded");
        clearActiveCamPill();
      },
      onSpinToggle: (spinning) => syncSpinButton(spinning)
    });
    syncSpinButton(state.stage.autoSpin);
  } catch (err) {
    console.error("3D stage failed:", err);
    container.innerHTML = `<div class="stage-loading">3D WebGL preview unavailable in this browser.</div>`;
  }

  wireControls();
  renderSquadGrid();
  selectPlayer(state.index, false);
});

function wireControls() {
  // Locker room tabs
  document.querySelectorAll(".locker-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.tab = btn.dataset.tab;
      document.querySelectorAll(".locker-tab").forEach((b) => {
        const active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-selected", String(active));
      });
      renderLockerBody();
    });
  });

  // Randomize & Reset
  document.getElementById("btnRandomFit").addEventListener("click", () => {
    const p = state.roster[state.index];
    state.fit = randomFit(state.fit.skin, state.fit.hair, state.fit.hairColor);
    savePlayerFit(p.id, state.fit);
    state.stage?.setPlayer({ number: p.number, backName: publicName(p) }, state.fit, { swoosh: true });
    renderLockerBody();
    updateFitSummary();
  });

  document.getElementById("btnResetFit").addEventListener("click", () => {
    const p = state.roster[state.index];
    clearPlayerFit(p.id);
    state.fit = getDefaultFit(state.index);
    state.stage?.setPlayer({ number: p.number, backName: publicName(p) }, state.fit, { swoosh: true });
    renderLockerBody();
    updateFitSummary();
  });

  // Stage camera & spin controls
  document.getElementById("btnTurnLeft").addEventListener("click", () => {
    clearActiveCamPill();
    state.stage?.nudgeRotation(-Math.PI / 4);
  });

  document.getElementById("btnTurnRight").addEventListener("click", () => {
    clearActiveCamPill();
    state.stage?.nudgeRotation(Math.PI / 4);
  });

  document.querySelectorAll(".cam-pill").forEach((btn) => {
    btn.addEventListener("click", () => {
      const cam = btn.dataset.cam;
      setActiveCamPill(cam);
      // Pause auto-spin on BACK or KICKS so the user can inspect cleanly
      if (cam === "back" || cam === "kicks") {
        state.stage?.setAutoSpin(false);
      }
      state.stage?.setCameraPreset(cam);
    });
  });

  document.getElementById("btnSpinToggle").addEventListener("click", () => {
    state.stage?.toggleAutoSpin();
  });

  // Keyboard arrow shortcuts for fast squad browsing
  document.addEventListener("keydown", (e) => {
    if (e.target.closest("input, select, textarea, button")) return;
    if (e.key === "ArrowLeft") selectPlayer((state.index - 1 + state.roster.length) % state.roster.length, true);
    if (e.key === "ArrowRight") selectPlayer((state.index + 1) % state.roster.length, true);
  });
}

function setActiveCamPill(cam) {
  document.querySelectorAll(".cam-pill").forEach((b) => {
    b.classList.toggle("is-active", b.dataset.cam === cam);
  });
}

function clearActiveCamPill() {
  document.querySelectorAll(".cam-pill").forEach((b) => b.classList.remove("is-active"));
}

function syncSpinButton(spinning) {
  const btn = document.getElementById("btnSpinToggle");
  const label = document.getElementById("spinToggleLabel");
  if (!btn || !label) return;
  btn.classList.toggle("is-spinning", spinning);
  btn.setAttribute("aria-pressed", String(spinning));
  label.textContent = spinning ? "Auto Spin" : "Paused";
}

function renderSquadGrid() {
  const grid = document.getElementById("squadGrid");
  grid.innerHTML = state.roster.map((p, i) => `
    <button type="button" role="option" class="squad-pill ${i === state.index ? "is-active" : ""}"
            data-idx="${i}" aria-selected="${i === state.index}">
      <span class="squad-pill__num">#${p.number}</span>
      <span class="squad-pill__name">${escapeHTML(publicName(p))}</span>
    </button>
  `).join("");

  grid.querySelectorAll("[data-idx]").forEach((btn) => {
    btn.addEventListener("click", () => selectPlayer(Number(btn.dataset.idx), true));
  });
}

function selectPlayer(idx, animate) {
  state.index = idx;
  const p = state.roster[idx];
  state.fit = getPlayerFit(p.id, idx);

  // Sync URL cleanly without page reload
  history.replaceState(null, "", `?player=${p.id}`);

  // Update squad grid active state
  document.querySelectorAll(".squad-pill").forEach((b, i) => {
    const active = i === idx;
    b.classList.toggle("is-active", active);
    b.setAttribute("aria-selected", String(active));
  });

  // Update banners & HUD (youth-safe public name)
  const display = publicName(p);
  document.title = `#${p.number} ${display} — Roster · Alcott Wildcats`;
  document.getElementById("activePlayerNum").textContent = `#${p.number}`;
  document.getElementById("activePlayerName").textContent = display.toUpperCase();
  document.getElementById("activePlayerRole").textContent = p.role;

  document.getElementById("stageBigNum").textContent = String(p.number).padStart(2, "0");
  document.getElementById("stagePillNum").textContent = `#${p.number}`;
  document.getElementById("stagePillName").textContent = display.toUpperCase();
  document.getElementById("stagePillRole").textContent = p.role.toUpperCase();

  state.stage?.setPlayer({ number: p.number, backName: display }, state.fit, { swoosh: animate });
  renderLockerBody();
  updateFitSummary();
}

function setFitField(key, value) {
  const p = state.roster[state.index];
  state.fit = { ...state.fit, [key]: value };
  savePlayerFit(p.id, state.fit);
  state.stage?.updateFit(state.fit);
  renderLockerBody();
  updateFitSummary();
}

function updateFitSummary() {
  const j = JERSEYS.find((x) => x.id === state.fit.jersey)?.label || "Home Royal";
  const k = KICKS.find((x) => x.id === state.fit.kicks)?.label || "Wildcat 1s";
  const hg = HEADGEAR.find((x) => x.id === state.fit.headgear);
  const parts = [j, k];
  if (hg && hg.id !== "none") parts.push(hg.label);
  document.getElementById("fitSummary").textContent = parts.join(" · ").toUpperCase();
}

function renderLockerBody() {
  const body = document.getElementById("lockerBody");
  const f = state.fit;

  if (state.tab === "kit") {
    const curJersey = JERSEYS.find((j) => j.id === f.jersey)?.label || "";
    const curShorts = SHORTS.find((s) => s.id === f.shorts)?.label || "";
    const curSocks = SOCKS.find((s) => s.id === f.socks)?.label || "";

    body.innerHTML = `
      <div class="gear-group">
        <div class="gear-group__head">
          <span class="gear-label">Jersey</span>
          <span class="gear-value">${escapeHTML(curJersey)}</span>
        </div>
        <div class="swatch-grid">
          ${JERSEYS.map((j) => `
            <button type="button" class="swatch-btn ${f.jersey === j.id ? "is-active" : ""}" data-key="jersey" data-val="${j.id}">
              <span class="swatch-dot" style="background:${j.swatch}"></span>
              <span>${escapeHTML(j.label)}</span>
            </button>
          `).join("")}
        </div>
      </div>

      <div class="gear-group">
        <div class="gear-group__head">
          <span class="gear-label">Shorts</span>
          <span class="gear-value">${escapeHTML(curShorts)}</span>
        </div>
        <div class="swatch-grid">
          ${SHORTS.map((s) => `
            <button type="button" class="swatch-btn ${f.shorts === s.id ? "is-active" : ""}" data-key="shorts" data-val="${s.id}">
              <span class="swatch-dot" style="background:${s.swatch}"></span>
              <span>${escapeHTML(s.label)}</span>
            </button>
          `).join("")}
        </div>
      </div>

      <div class="gear-group">
        <div class="gear-group__head">
          <span class="gear-label">Crew Socks</span>
          <span class="gear-value">${escapeHTML(curSocks)}</span>
        </div>
        <div class="opt-row">
          ${SOCKS.map((s) => `
            <button type="button" class="swatch-btn ${f.socks === s.id ? "is-active" : ""}" data-key="socks" data-val="${s.id}">
              <span class="swatch-dot" style="background:${s.swatch}"></span>
              <span>${escapeHTML(s.label)}</span>
            </button>
          `).join("")}
        </div>
      </div>
    `;
  } else if (state.tab === "kicks") {
    const curKicks = KICKS.find((k) => k.id === f.kicks)?.label || "";
    body.innerHTML = `
      <div class="gear-group">
        <div class="gear-group__head">
          <span class="gear-label">High-Top Sneakers</span>
          <span class="gear-value">${escapeHTML(curKicks)}</span>
        </div>
        <div class="swatch-grid swatch-grid--kicks">
          ${KICKS.map((k) => `
            <button type="button" class="swatch-btn ${f.kicks === k.id ? "is-active" : ""}" data-key="kicks" data-val="${k.id}">
              <span class="swatch-dot" style="background:${k.swatch}"></span>
              <span>${escapeHTML(k.label)}</span>
            </button>
          `).join("")}
        </div>
      </div>

      <div class="gear-group">
        <div class="gear-group__head">
          <span class="gear-label">Sneaker Cam</span>
          <span class="gear-value">CLOSE-UP VIEW</span>
        </div>
        <button type="button" class="kicks-cam-cta" id="btnKicksZoom">
          <span aria-hidden="true">👟</span> Zoom Camera to Kicks
        </button>
      </div>
    `;
  } else if (state.tab === "gear") {
    body.innerHTML = `
      <div class="gear-group">
        <div class="gear-group__head">
          <span class="gear-label">Headgear</span>
          <span class="gear-value">${escapeHTML(HEADGEAR.find((x) => x.id === f.headgear)?.label || "None")}</span>
        </div>
        <div class="opt-row">
          ${HEADGEAR.map((g) => `
            <button type="button" class="opt-pill ${f.headgear === g.id ? "is-active" : ""}" data-key="headgear" data-val="${g.id}">
              ${escapeHTML(g.label)}
            </button>
          `).join("")}
        </div>
      </div>

      <div class="gear-group">
        <div class="gear-group__head">
          <span class="gear-label">Shooting Sleeve</span>
          <span class="gear-value">${escapeHTML(ARM_SLEEVES.find((x) => x.id === f.sleeve)?.label || "None")}</span>
        </div>
        <div class="opt-row">
          ${ARM_SLEEVES.map((g) => `
            <button type="button" class="opt-pill ${f.sleeve === g.id ? "is-active" : ""}" data-key="sleeve" data-val="${g.id}">
              ${escapeHTML(g.label)}
            </button>
          `).join("")}
        </div>
      </div>

      <div class="gear-group">
        <div class="gear-group__head">
          <span class="gear-label">Leg Compression</span>
          <span class="gear-value">${escapeHTML(LEG_GEAR.find((x) => x.id === f.legGear)?.label || "None")}</span>
        </div>
        <div class="opt-row">
          ${LEG_GEAR.map((g) => `
            <button type="button" class="opt-pill ${f.legGear === g.id ? "is-active" : ""}" data-key="legGear" data-val="${g.id}">
              ${escapeHTML(g.label)}
            </button>
          `).join("")}
        </div>
      </div>

      <div class="gear-split-row">
        <div class="gear-group">
          <span class="gear-label">Basketball Pose</span>
          <div class="opt-row">
            ${BALL_MODES.map((b) => `
              <button type="button" class="opt-pill ${f.ball === b.id ? "is-active" : ""}" data-key="ball" data-val="${b.id}">
                ${escapeHTML(b.label)}
              </button>
            `).join("")}
          </div>
        </div>

        <div class="gear-group">
          <span class="gear-label">Wristbands</span>
          <div class="opt-row">
            <button type="button" class="opt-pill ${f.wristbands ? "is-active" : ""}" data-toggle="wristbands">
              ${f.wristbands ? "On" : "Off"}
            </button>
          </div>
        </div>
      </div>

      <div class="gear-group">
        <div class="gear-group__head">
          <span class="gear-label">Accessory Color</span>
          <span class="gear-value">${escapeHTML(ACCENT_COLORS.find((x) => x.id === f.accent)?.label || "")}</span>
        </div>
        <div class="color-dots">
          ${ACCENT_COLORS.map((c) => `
            <button type="button" class="color-dot-btn ${f.accent === c.id ? "is-active" : ""}"
                    style="background:${c.hex}" title="${escapeHTML(c.label)}" aria-label="${escapeHTML(c.label)}"
                    data-key="accent" data-val="${c.id}"></button>
          `).join("")}
        </div>
      </div>
    `;
  } else if (state.tab === "look") {
    body.innerHTML = `
      <div class="gear-group">
        <div class="gear-group__head">
          <span class="gear-label">Skin Tone</span>
          <span class="gear-value">${escapeHTML(SKIN_TONES.find((x) => x.id === f.skin)?.label || "")}</span>
        </div>
        <div class="color-dots">
          ${SKIN_TONES.map((s) => `
            <button type="button" class="color-dot-btn ${f.skin === s.id ? "is-active" : ""}"
                    style="background:${s.hex}" title="${escapeHTML(s.label)}" aria-label="${escapeHTML(s.label)}"
                    data-key="skin" data-val="${s.id}"></button>
          `).join("")}
        </div>
      </div>

      <div class="gear-group">
        <div class="gear-group__head">
          <span class="gear-label">Hair Style</span>
          <span class="gear-value">${escapeHTML(HAIR_STYLES.find((x) => x.id === f.hair)?.label || "")}</span>
        </div>
        <div class="opt-row">
          ${HAIR_STYLES.map((h) => `
            <button type="button" class="opt-pill ${f.hair === h.id ? "is-active" : ""}" data-key="hair" data-val="${h.id}">
              ${escapeHTML(h.label)}
            </button>
          `).join("")}
        </div>
      </div>

      <div class="gear-group">
        <div class="gear-group__head">
          <span class="gear-label">Hair Color</span>
          <span class="gear-value">${escapeHTML(HAIR_COLORS.find((x) => x.id === f.hairColor)?.label || "")}</span>
        </div>
        <div class="color-dots">
          ${HAIR_COLORS.map((c) => `
            <button type="button" class="color-dot-btn ${f.hairColor === c.id ? "is-active" : ""}"
                    style="background:${c.hex}" title="${escapeHTML(c.label)}" aria-label="${escapeHTML(c.label)}"
                    data-key="hairColor" data-val="${c.id}"></button>
          `).join("")}
        </div>
      </div>
    `;
  }

  // Bind dynamic option clicks
  body.querySelectorAll("[data-key]").forEach((btn) => {
    btn.addEventListener("click", () => setFitField(btn.dataset.key, btn.dataset.val));
  });

  body.querySelectorAll("[data-toggle]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const k = btn.dataset.toggle;
      setFitField(k, !state.fit[k]);
    });
  });

  const kicksBtn = document.getElementById("btnKicksZoom");
  if (kicksBtn) {
    kicksBtn.addEventListener("click", () => {
      setActiveCamPill("kicks");
      state.stage?.setAutoSpin(false);
      state.stage?.setCameraPreset("kicks");
    });
  }
}
