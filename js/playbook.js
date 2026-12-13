// ============================================================================
// PLAYBOOK — SNAPPY ANIMATED COURT DIAGRAMS + 4 SELECTABLE COURT SKINS
// ============================================================================

const SVG_NS = "http://www.w3.org/2000/svg";
const PREFERS_REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
const STEP_MS = 2200; // Snappier video-game pacing
const SKIN_KEY = "wildcats_court_skin";

const SKINS = {
  wildcat: {
    floor: ["#e4b774", "#d6a056", "#c58b3f"],
    planks: true,
    token: ["#60a5fa", "#1d74f5", "#00539f"],
    arrows: { cut: "#e11d48", fill: "#0284c7", dribble: "#0284c7", pass: "#facc15" },
    logoOpacity: 0.92
  },
  night2k: {
    floor: ["#0b1938", "#0e244d", "#071229"],
    planks: true,
    token: ["#60a5fa", "#1d74f5", "#00539f"],
    arrows: { cut: "#fb7185", fill: "#38bdf8", dribble: "#38bdf8", pass: "#fbbf24" },
    logoOpacity: 0.55
  },
  blacktop: {
    floor: ["#2b2b31", "#222227", "#18181b"],
    planks: false,
    token: ["#fb923c", "#ea580c", "#9a3412"],
    arrows: { cut: "#fb7185", fill: "#38bdf8", dribble: "#38bdf8", pass: "#fde047" },
    logoOpacity: 0.45
  },
  arcade: {
    floor: ["#1e1b4b", "#17103b", "#0f0826"],
    planks: true,
    token: ["#f472b6", "#c026d3", "#701a75"],
    arrows: { cut: "#f43f5e", fill: "#22d3ee", dribble: "#22d3ee", pass: "#facc15" },
    logoOpacity: 0.62
  }
};

const H = {
  hoop: [500, 212], top: [500, 590],
  lw: [175, 430], rw: [825, 430], lc: [95, 140], rc: [905, 140],
  nail: [500, 412], lblock: [362, 235], rblock: [638, 235],
  lelbow: [385, 412], relbow: [615, 412]
};

const PLAYS = [
  {
    id: "five-out",
    name: "5-Out Pass & Cut",
    tag: "BASE OFFENSE",
    court: "half",
    summary: "Two rules, five spots: pass 1 spot away, cut to the rim, fill toward the ball.",
    steps: [
      { title: "5-Out Spacing", cue: "Five spots outside the arc: two corners, two wings, and 5 up top. Paint stays wide open.",
        pos: { 5: H.top, 1: H.lw, 2: H.lc, 3: H.rw, 4: H.rc }, ball: "5" },
      { title: "Pass 1 Spot Away", cue: "5 passes to the wing — one spot away. Catch facing the rim.", ball: "1" },
      { title: "Cut to the Rim", cue: "Rule 1: right after you pass, sprint and touch the spot under the hoop with hands ready.",
        pos: { 5: H.hoop } },
      { title: "Fill Toward the Ball", cue: "Rule 2: spot above you empty? Fill it! 3 fills top, 4 fills wing, 5 exits to open corner.",
        pos: { 3: H.top, 4: H.rw, 5: H.rc }, moves: { 3: "fill", 4: "fill", 5: "fill" } },
      { title: "Next Pass, Next Cut", cue: "1 passes to the top and cuts. 2 fills wing. Keep moving until somebody gets a layup.",
        pos: { 1: H.hoop, 2: H.lw }, ball: "3", moves: { 2: "fill" } }
    ]
  },
  {
    id: "transition",
    name: "0–4 Second Break",
    tag: "TRANSITION",
    court: "full",
    summary: "Rebound, 2-second outlet, sprint the lanes. Corners first, wings next, 5 trails.",
    steps: [
      { title: "Rebound — Chin It!", cue: "5 grabs the board with two hands and chins it. Everyone else: turn and sprint.",
        pos: { 5: [165, 390], 1: [300, 250], 2: [270, 560], 3: [340, 330], 4: [360, 470] }, ball: "5" },
      { title: "Outlet in 2 Seconds", cue: "1 gets wide to the sideline and 5 hits the outlet. First two runners sprint the sidelines.",
        pos: { 1: [330, 125], 3: [600, 92], 2: [600, 688] }, ball: "1" },
      { title: "Fill the Lanes", cue: "Corners first (3 & 2), wings next (4), 5 trails. A pass ahead beats a dribble!",
        pos: { 3: [1300, 95], 2: [1300, 685], 1: [860, 190], 4: [1060, 575], 5: [760, 390] }, moves: { 5: "fill" } },
      { title: "Spots in 4 Seconds", cue: "1 lands on the wing, 5 trails to top of the key. Instant 5-Out spacing.",
        pos: { 1: [1060, 205], 5: [985, 390] }, moves: { 5: "fill" } },
      { title: "First Pass = First Cut", cue: "1 hits the corner and cuts straight to the rim. Flow right into 5-Out motion.",
        pos: { 1: [1235, 390] }, ball: "3" }
    ]
  },
  {
    id: "zone",
    name: "Beat the 2-3 Zone",
    tag: "ZONE OFFENSE",
    court: "half",
    summary: "Touch the Nail (middle of the FT line). The zone collapses — dump it off or kick it out.",
    steps: [
      { title: "Find the Holes", cue: "Attack the soft spots: the Nail and the short corners. 4 hides behind the zone on the baseline.",
        pos: { 1: H.top, 2: H.lw, 3: H.rw, 4: [255, 150], 5: [690, 270] }, ball: "1",
        def: [[400, 475], [600, 475], [285, 255], [500, 235], [715, 255]] },
      { title: "Flash to the Nail", cue: "5 flashes to the Nail with hands up and 1 hits him. The whole zone collapses.",
        pos: { 5: H.nail }, ball: "5",
        def: [[440, 455], [560, 455], [300, 255], [500, 320], [700, 255]] },
      { title: "Face Up & Dump Off", cue: "Center stepped up — 4 dives from the short corner for the layup! Wing helps? Kick to 2.",
        pos: { 4: [445, 205] }, ball: "4",
        def: [[440, 455], [560, 455], [320, 300], [500, 320], [690, 260]] }
    ]
  },
  {
    id: "five-out-backcut",
    name: "5-Out Backcut",
    tag: "5-OUT VARIATION",
    court: "half",
    summary: "Swing 2 passes around the perimeter. When the wing defender overplays the 3rd pass, cut backdoor for a layup.",
    steps: [
      { title: "5-Out Spacing", cue: "Start in 5-Out with 2 in the left corner. Paint stays wide open while the defense locks onto the wings.",
        pos: { 2: H.lc, 1: H.lw, 5: H.top, 3: H.rw, 4: H.rc }, ball: "2",
        def: [[175, 195], [248, 392], [500, 505], [752, 392], [825, 195]] },
      { title: "Pass 1: Corner to Wing", cue: "First perimeter pass: 2 hits 1 on the left wing. The defense shifts toward the ball.",
        ball: "1",
        def: [[185, 225], [242, 412], [472, 512], [728, 412], [810, 215]] },
      { title: "Pass 2: Swing to Top", cue: "Second perimeter pass: 1 swings to 5 up top. 3 steps up to sell the catch — and the wing defender jumps high to deny!",
        pos: { 3: [842, 470] }, ball: "5", moves: { 3: "fill" },
        def: [[210, 220], [268, 405], [500, 520], [742, 488], [805, 220]] },
      { title: "Backcut to the Rim!", cue: "Defender overplayed? Plant hard and slash backdoor behind them! 5 threads the bounce pass to 3 for a layup.",
        pos: { 3: H.hoop }, ball: "3",
        def: [[245, 235], [300, 385], [500, 495], [685, 360], [775, 240]] },
      { title: "Fill & Crash the Glass", cue: "4 fills up to the open wing to hold spacing while 1 and 2 crash the boards for any putback.",
        pos: { 4: H.rw, 1: [335, 275], 2: [310, 175] }, moves: { 4: "fill", 1: "fill", 2: "fill" },
        def: [[340, 215], [375, 290], [515, 345], [610, 245], [760, 360]] }
    ]
  }
];

PLAYS.forEach((play) => {
  let pos = {}, def = null, ball = null;
  play.resolved = play.steps.map((s) => {
    pos = { ...pos, ...(s.pos || {}) };
    def = s.def || def;
    ball = s.ball || ball;
    return { pos, def, ball };
  });
});

const pb = {
  play: PLAYS[0],
  skin: localStorage.getItem(SKIN_KEY) || "wildcat",
  step: 0,
  playing: !PREFERS_REDUCED,
  timer: null,
  tokens: {},
  defs: [],
  ballEl: null,
  trailsEl: null
};

if (!SKINS[pb.skin]) pb.skin = "wildcat";

function el(tag, attrs = {}, parent) {
  const node = document.createElementNS(SVG_NS, tag);
  Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, v));
  if (parent) parent.appendChild(node);
  return node;
}

function place(node, [x, y]) {
  node.style.transform = `translate(${x}px, ${y}px)`;
}

function buildDefs(svg) {
  const skin = SKINS[pb.skin];
  const defs = el("defs", {}, svg);

  const floor = el("linearGradient", { id: "floorGrad", x1: "0", y1: "0", x2: "1", y2: "1" }, defs);
  el("stop", { offset: "0%", "stop-color": skin.floor[0] }, floor);
  el("stop", { offset: "55%", "stop-color": skin.floor[1] }, floor);
  el("stop", { offset: "100%", "stop-color": skin.floor[2] }, floor);

  if (skin.planks) {
    const pat = el("pattern", { id: "plankPat", width: 44, height: 140, patternUnits: "userSpaceOnUse" }, defs);
    el("line", { x1: 0, y1: 0, x2: 0, y2: 140, class: "c-plank" }, pat);
    el("line", { x1: 0, y1: 70, x2: 44, y2: 70, class: "c-plank" }, pat);
  }

  const tok = el("radialGradient", { id: "tokenGrad", cx: "35%", cy: "30%", r: "75%" }, defs);
  el("stop", { offset: "0%", "stop-color": skin.token[0] }, tok);
  el("stop", { offset: "60%", "stop-color": skin.token[1] }, tok);
  el("stop", { offset: "100%", "stop-color": skin.token[2] }, tok);

  Object.entries(skin.arrows).forEach(([k, c]) => {
    const m = el("marker", {
      id: `arrow-${k}`, viewBox: "0 0 10 10", refX: "7", refY: "5",
      markerWidth: "16", markerHeight: "16", markerUnits: "userSpaceOnUse", orient: "auto-start-reverse"
    }, defs);
    el("path", { d: "M 0 0 L 10 5 L 0 10 z", fill: c }, m);
  });

  // Clip path for half-court circle logo so Wildcat sits crisp inside the half-court circle
  const hcClip = el("clipPath", { id: "halfCircleClip" }, defs);
  el("circle", { cx: 500, cy: 800, r: 104 }, hcClip);
}

function drawHalfCourt(svg) {
  const skin = SKINS[pb.skin];
  svg.setAttribute("viewBox", "0 0 1000 820");
  el("rect", { x: 0, y: 0, width: 1000, height: 820, class: "c-apron" }, svg);
  el("rect", { x: 50, y: 70, width: 900, height: 730, class: "c-floor" }, svg);
  if (skin.planks) el("rect", { x: 50, y: 70, width: 900, height: 730, fill: "url(#plankPat)" }, svg);

  // Half-court circle with prominent Wildcat mascot logo (especially bold on Wildcat Gym!)
  el("path", { d: "M 392 800 A 108 108 0 0 1 608 800 Z", class: "c-center-circle" }, svg);
  const logoGroup = el("g", { "clip-path": "url(#halfCircleClip)" }, svg);
  el("image", {
    href: "assets/wildcat-mascot.png",
    x: 422, y: 706, width: 156, height: 156,
    opacity: skin.logoOpacity
  }, logoGroup);

  el("rect", { x: 50, y: 70, width: 900, height: 730, class: "c-line" }, svg);
  el("rect", { x: 392, y: 70, width: 216, height: 342, class: "c-paint" }, svg);
  el("path", { d: "M 392 412 A 108 108 0 0 0 608 412", class: "c-line c-line--thin" }, svg);
  el("path", { d: "M 392 412 A 108 108 0 0 1 608 412", class: "c-line c-line--dash" }, svg);
  el("path", { d: "M 150 70 L 150 229 A 356 356 0 1 0 850 229 L 850 70", class: "c-line" }, svg);
  el("path", { d: "M 428 164 A 72 72 0 0 0 572 164", class: "c-line c-line--thin" }, svg);
  [190, 250, 310].forEach((y) => {
    el("line", { x1: 380, y1: y, x2: 392, y2: y, class: "c-line c-line--thin" }, svg);
    el("line", { x1: 608, y1: y, x2: 620, y2: y, class: "c-line c-line--thin" }, svg);
  });
  el("line", { x1: 446, y1: 142, x2: 554, y2: 142, class: "c-board" }, svg);
  el("line", { x1: 500, y1: 142, x2: 500, y2: 150, class: "c-board" }, svg);
  el("circle", { cx: 500, cy: 164, r: 14, class: "c-rim" }, svg);
  [H.lc, H.lw, H.top, H.rw, H.rc].forEach(([x, y]) => el("circle", { cx: x, cy: y, r: 30, class: "c-spot" }, svg));

  const t = el("text", { x: 790, y: 52, "text-anchor": "middle", "font-size": 16, class: "c-text" }, svg);
  t.textContent = pb.skin === "wildcat" ? "ALCOTT WILDCATS HOME GYM" : "BASELINE";
}

function drawFullCourt(svg) {
  const skin = SKINS[pb.skin];
  svg.setAttribute("viewBox", "0 0 1400 780");
  el("rect", { x: 0, y: 0, width: 1400, height: 780, class: "c-apron" }, svg);
  el("rect", { x: 42, y: 40, width: 1316, height: 700, class: "c-floor" }, svg);
  if (skin.planks) el("rect", { x: 42, y: 40, width: 1316, height: 700, fill: "url(#plankPat)" }, svg);
  el("rect", { x: 42, y: 40, width: 1316, height: 700, class: "c-line" }, svg);
  el("line", { x1: 700, y1: 40, x2: 700, y2: 740, class: "c-line" }, svg);
  el("circle", { cx: 700, cy: 390, r: 92, class: "c-center-circle" }, svg);
  el("image", { href: "assets/wildcat-mascot.png", x: 632, y: 322, width: 136, height: 136, opacity: skin.logoOpacity }, svg);

  // Left end
  el("rect", { x: 42, y: 306, width: 266, height: 168, class: "c-paint" }, svg);
  el("circle", { cx: 308, cy: 390, r: 84, class: "c-line c-line--thin" }, svg);
  el("path", { d: "M 42 120 L 173 120 A 276 276 0 1 1 173 660 L 42 660", class: "c-line" }, svg);
  el("line", { x1: 98, y1: 350, x2: 98, y2: 430, class: "c-board" }, svg);
  el("circle", { cx: 116, cy: 390, r: 12, class: "c-rim" }, svg);
  // Right end
  el("rect", { x: 1092, y: 306, width: 266, height: 168, class: "c-paint" }, svg);
  el("circle", { cx: 1092, cy: 390, r: 84, class: "c-line c-line--thin" }, svg);
  el("path", { d: "M 1358 120 L 1227 120 A 276 276 0 1 0 1227 660 L 1358 660", class: "c-line" }, svg);
  el("line", { x1: 1302, y1: 350, x2: 1302, y2: 430, class: "c-board" }, svg);
  el("circle", { cx: 1284, cy: 390, r: 12, class: "c-rim" }, svg);

  const a = el("text", { x: 371, y: 27, "text-anchor": "middle", "font-size": 15, class: "c-text" }, svg);
  a.textContent = "DEFENSE";
  const b = el("text", { x: 1029, y: 27, "text-anchor": "middle", "font-size": 15, class: "c-text" }, svg);
  b.textContent = "ATTACK →";
}

function buildCourt() {
  const svg = document.getElementById("court");
  svg.innerHTML = "";
  buildDefs(svg);
  if (pb.play.court === "full") drawFullCourt(svg);
  else drawHalfCourt(svg);

  pb.trailsEl = el("g", { class: "trails" }, svg);
  const defLayer = el("g", {}, svg);
  const tokLayer = el("g", {}, svg);

  pb.defs = [];
  const firstDef = pb.play.resolved.find((r) => r.def);
  if (firstDef) {
    firstDef.def.forEach(() => {
      const g = el("g", { class: "token def" }, defLayer);
      el("circle", { r: 22, class: "def__body" }, g);
      el("line", { x1: -9, y1: -9, x2: 9, y2: 9, class: "def__x" }, g);
      el("line", { x1: 9, y1: -9, x2: -9, y2: 9, class: "def__x" }, g);
      pb.defs.push(g);
    });
  }

  pb.tokens = {};
  Object.keys(pb.play.resolved[0].pos).forEach((id) => {
    const g = el("g", { class: "token" }, tokLayer);
    el("circle", { r: 31, class: "token__ring" }, g);
    el("circle", { r: 24, class: "token__body" }, g);
    const txt = el("text", { class: "token__num" }, g);
    txt.textContent = id;
    pb.tokens[id] = g;
  });

  const ball = el("g", { class: "ball" }, svg);
  el("circle", { r: 11, class: "ball__body" }, ball);
  el("path", { d: "M -11 0 L 11 0 M 0 -11 L 0 11", class: "ball__seam" }, ball);
  pb.ballEl = ball;
}

function applyState(r, ballMs) {
  Object.entries(r.pos).forEach(([id, p]) => {
    place(pb.tokens[id], p);
    pb.tokens[id].classList.toggle("has-ball", id === r.ball);
  });
  if (r.def) r.def.forEach((p, i) => pb.defs[i] && place(pb.defs[i], p));
  const bp = r.pos[r.ball];
  if (!PREFERS_REDUCED) pb.ballEl.style.transitionDuration = ballMs ? `${ballMs}ms` : "";
  place(pb.ballEl, [bp[0] + 20, bp[1] - 20]);
}

function shorten([x1, y1], [x2, y2], startCut, endCut) {
  const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1;
  const ux = dx / len, uy = dy / len;
  return { a: [x1 + ux * startCut, y1 + uy * startCut], b: [x2 - ux * endCut, y2 - uy * endCut], ux, uy, len };
}

function drawTrail(type, from, to) {
  const g = pb.trailsEl;
  if (type === "pass") {
    const { a, b } = shorten(from, to, 30, 34);
    el("path", { d: `M ${a[0]} ${a[1]} L ${b[0]} ${b[1]}`, class: "trail trail--pass", "marker-end": "url(#arrow-pass)" }, g);
    return;
  }
  const { a, b, ux, uy, len } = shorten(from, to, 26, type === "screen" ? 28 : 34);
  if (len < 70) return;
  if (type === "dribble") {
    const pts = [a];
    const waves = Math.max(3, Math.floor(Math.hypot(b[0] - a[0], b[1] - a[1]) / 26));
    for (let i = 1; i < waves; i++) {
      const t = i / waves, amp = i % 2 ? 9 : -9;
      pts.push([a[0] + (b[0] - a[0]) * t - uy * amp, a[1] + (b[1] - a[1]) * t + ux * amp]);
    }
    pts.push(b);
    el("path", { d: `M ${pts.map((p) => p.join(" ")).join(" L ")}`, pathLength: 1, class: "trail trail--dribble", "marker-end": "url(#arrow-dribble)" }, g);
    return;
  }
  el("path", {
    d: `M ${a[0]} ${a[1]} L ${b[0]} ${b[1]}`, pathLength: 1, class: `trail trail--${type}`,
    ...(type === "screen" ? {} : { "marker-end": `url(#arrow-${type})` })
  }, g);
  if (type === "screen") {
    const px = -uy * 16, py = ux * 16;
    el("path", { d: `M ${b[0] + px} ${b[1] + py} L ${b[0] - px} ${b[1] - py}`, pathLength: 1, class: "trail trail--screen" }, g);
  }
}

function drawTrailsFor(i) {
  pb.trailsEl.innerHTML = "";
  if (i === 0) return;
  const prev = pb.play.resolved[i - 1], cur = pb.play.resolved[i];
  const moves = pb.play.steps[i].moves || {};
  if (prev.ball !== cur.ball) drawTrail("pass", prev.pos[prev.ball], cur.pos[cur.ball]);
  Object.keys(cur.pos).forEach((id) => {
    const a = prev.pos[id], b = cur.pos[id];
    if (a[0] === b[0] && a[1] === b[1]) return;
    const kept = prev.ball === id && cur.ball === id;
    drawTrail(moves[id] || (kept ? "dribble" : "cut"), a, b);
  });
}

function showStep(i) {
  const svg = document.getElementById("court");
  const prevIdx = Math.max(0, i - 1);
  const prev = pb.play.resolved[prevIdx];
  const cur = pb.play.resolved[i];

  svg.classList.add("no-anim");
  applyState(prev);
  void svg.getBoundingClientRect();
  svg.classList.remove("no-anim");

  pb.step = i;
  requestAnimationFrame(() => {
    applyState(cur, prev.ball !== cur.ball ? 420 : 650);
    drawTrailsFor(i);
  });
  renderStepPanel();
}

function renderStepPanel() {
  const play = pb.play, step = play.steps[pb.step];
  document.getElementById("stepCount").textContent = `STEP ${pb.step + 1} / ${play.steps.length}`;
  document.getElementById("stepTitle").textContent = step.title;
  document.getElementById("stepCue").textContent = step.cue;
  document.querySelectorAll("#stepList button").forEach((btn, idx) => {
    if (idx === pb.step) btn.setAttribute("aria-current", "step");
    else btn.removeAttribute("aria-current");
    btn.classList.toggle("is-done", idx < pb.step);
  });
}

function schedule() {
  clearTimeout(pb.timer);
  if (!pb.playing) return;
  const last = pb.step === pb.play.steps.length - 1;
  pb.timer = setTimeout(() => {
    showStep(last ? 0 : pb.step + 1);
    schedule();
  }, last ? STEP_MS + 1100 : STEP_MS);
}

function setPlaying(on) {
  pb.playing = on;
  document.getElementById("btnPlay").textContent = on ? "Pause" : "Play";
  schedule();
}

function applySkin(skinId) {
  pb.skin = SKINS[skinId] ? skinId : "wildcat";
  localStorage.setItem(SKIN_KEY, pb.skin);
  document.body.dataset.skin = pb.skin;
  document.querySelectorAll("#skinSelect [data-skin]").forEach((btn) => {
    const active = btn.dataset.skin === pb.skin;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-checked", String(active));
  });
  buildCourt();
  showStep(pb.step);
}

function selectPlay(id, updateHash = true) {
  pb.play = PLAYS.find((p) => p.id === id) || PLAYS[0];
  document.querySelectorAll(".play-pill").forEach((c) => c.setAttribute("aria-selected", String(c.dataset.play === pb.play.id)));
  document.getElementById("playTag").textContent = pb.play.tag;
  document.getElementById("playName").textContent = pb.play.name;
  document.getElementById("playSummary").textContent = pb.play.summary;
  document.getElementById("stepList").innerHTML = pb.play.steps.map((s, i) =>
    `<li><button type="button" data-step="${i}">${escapeHTML(s.title)}</button></li>`).join("");
  document.querySelectorAll("#stepList [data-step]").forEach((btn) => {
    btn.addEventListener("click", () => {
      showStep(Number(btn.dataset.step));
      schedule();
    });
  });
  if (updateHash) history.replaceState(null, "", `#${pb.play.id}`);
  buildCourt();
  showStep(0);
  schedule();
}

document.addEventListener("DOMContentLoaded", () => {
  const select = document.getElementById("playSelect");
  select.innerHTML = PLAYS.map((p, i) => `
    <button type="button" role="tab" class="play-pill" data-play="${p.id}" aria-selected="false">
      <span class="play-pill__num">${String(i + 1).padStart(2, "0")}</span>
      <span>${escapeHTML(p.name)}</span>
    </button>`).join("");
  select.querySelectorAll("[data-play]").forEach((btn) => btn.addEventListener("click", () => selectPlay(btn.dataset.play)));

  document.querySelectorAll("#skinSelect [data-skin]").forEach((btn) => {
    btn.addEventListener("click", () => applySkin(btn.dataset.skin));
  });

  document.getElementById("btnPrev").addEventListener("click", () => { showStep(Math.max(0, pb.step - 1)); schedule(); });
  document.getElementById("btnNext").addEventListener("click", () => { showStep((pb.step + 1) % pb.play.steps.length); schedule(); });
  document.getElementById("btnReplay").addEventListener("click", () => { showStep(0); setPlaying(true); });
  document.getElementById("btnPlay").addEventListener("click", () => setPlaying(!pb.playing));

  document.body.dataset.skin = pb.skin;
  document.querySelectorAll("#skinSelect [data-skin]").forEach((btn) => {
    const active = btn.dataset.skin === pb.skin;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-checked", String(active));
  });

  document.getElementById("btnPlay").textContent = pb.playing ? "Pause" : "Play";
  selectPlay(location.hash.slice(1) || PLAYS[0].id, false);
  window.addEventListener("hashchange", () => selectPlay(location.hash.slice(1), false));
});
