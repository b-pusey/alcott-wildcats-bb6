// ============================================================================
// PLAYBOOK — animated court diagrams
// Each step lists only what changes; positions carry forward from prior steps.
// Movement trails are derived automatically: moved token = cut (or dribble if
// it kept the ball), ball changing hands = pass. Override per token via `moves`.
// ============================================================================

const SVG_NS = "http://www.w3.org/2000/svg";
const PREFERS_REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
const STEP_MS = 3000;

// ---------- Half-court landmarks (viewBox 0 0 1000 820, baseline y=70) ----------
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
    tag: "OFFENSE 1 · OUR BASE",
    court: "half",
    video: { id: "aRzLO-yLdU0", title: "5 Out Motion Offense – Intro to Pass and Cut" },
    summary: "Two rules, five spots, no plays to call: pass and cut to the rim, then fill toward the ball.",
    steps: [
      { title: "5-Out Spacing", cue: "Five spots, all outside the arc: two corners, two wings, and 5 up top. The paint stays empty for cutters.",
        pos: { 5: H.top, 1: H.lw, 2: H.lc, 3: H.rw, 4: H.rc }, ball: "5" },
      { title: "Pass 1 Spot Away", cue: "5 passes to the wing — one spot away. Catch it facing the rim.", ball: "1" },
      { title: "Cut to the Rim", cue: "Rule 1: right after you pass, sprint and touch the spot under the hoop. Hands up — 1 is looking for you.",
        pos: { 5: H.hoop } },
      { title: "Fill Toward the Ball", cue: "Rule 2: the empty spot above you? Fill it. 3 fills the top, 4 fills the wing, and 5 exits to the open corner.",
        pos: { 3: H.top, 4: H.rw, 5: H.rc }, moves: { 3: "fill", 4: "fill", 5: "fill" } },
      { title: "Next Pass, Next Cut", cue: "1 passes to the top and cuts. 2 fills up to the wing. We keep going until somebody gets a layup.",
        pos: { 1: H.hoop, 2: H.lw }, ball: "3", moves: { 2: "fill" } }
    ]
  },
  {
    id: "transition",
    name: "0–4 Second Break",
    tag: "TRANSITION · RUN!",
    court: "full",
    video: { id: "rHht1_oH_ps", title: "How To Run a 5 Out Basketball Motion Offense" },
    summary: "Rebound, outlet, and run. Corners first, wings next, 5 trails. We beat the defense down the floor.",
    steps: [
      { title: "Rebound — Chin It!", cue: "5 grabs the defensive rebound with two hands and chins it. Everyone else: turn and run.",
        pos: { 5: [165, 390], 1: [300, 250], 2: [270, 560], 3: [340, 330], 4: [360, 470] }, ball: "5" },
      { title: "Outlet in 2 Seconds", cue: "1 gets wide to the sideline and 5 hits him with the outlet. The first two runners sprint the sidelines.",
        pos: { 1: [330, 125], 3: [600, 92], 2: [600, 688] }, ball: "1" },
      { title: "Fill the Lanes", cue: "Corners first (3 and 2), wings next (4), and 5 trails. A pass ahead beats a dribble — so run!",
        pos: { 3: [1300, 95], 2: [1300, 685], 1: [860, 190], 4: [1060, 575], 5: [760, 390] }, moves: { 5: "fill" } },
      { title: "Spots in 4 Seconds", cue: "1 lands on the wing, 5 trails to the top of the key. That's 5-Out spacing — and we never stopped running.",
        pos: { 1: [1060, 205], 5: [985, 390] }, moves: { 5: "fill" } },
      { title: "First Pass = First Cut", cue: "1 passes to the corner and cuts to the rim. We flow straight into 5-Out motion. No stopping, no resetting.",
        pos: { 1: [1235, 390] }, ball: "3" }
    ]
  },
  {
    id: "zone",
    name: "Beat the 2-3 Zone",
    tag: "ZONE OFFENSE · NEW",
    isNew: true,
    court: "half",
    video: { id: "vYCgB6H3xJg", title: "How to Beat a 2-3 Zone Using High-Low Action" },
    summary: "Get the ball to the Nail. The zone has to collapse — and that opens the dump-off and the kick-out.",
    steps: [
      { title: "Find the Holes", cue: "A zone guards areas, not players. The holes: the Nail (middle of the free-throw line) and the short corners. 4 hides on the baseline.",
        pos: { 1: H.top, 2: H.lw, 3: H.rw, 4: [255, 150], 5: [690, 270] }, ball: "1",
        def: [[400, 475], [600, 475], [285, 255], [500, 235], [715, 255]] },
      { title: "Flash to the Nail", cue: "5 flashes to the Nail with hands up and 1 hits him. Now the whole zone has to look at the ball in the middle.",
        pos: { 5: H.nail }, ball: "5",
        def: [[440, 455], [560, 455], [300, 255], [500, 320], [700, 255]] },
      { title: "Face Up & Dump It Off", cue: "5 turns and faces the rim. The middle defender stepped up — so 4 dives from the short corner for the layup. If the wing helps instead, kick it to 2 for the open shot.",
        pos: { 4: [445, 205] }, ball: "4",
        def: [[440, 455], [560, 455], [320, 300], [500, 320], [690, 260]] }
    ]
  },
  {
    id: "blob",
    name: "Box BLOB",
    tag: "BASELINE OUT OF BOUNDS · NEW",
    isNew: true,
    court: "half",
    summary: "Baseline out of bounds under our basket. Line up in a box, screen for the shooter, and the screener rolls to the rim.",
    steps: [
      { title: "Line Up in a Box", cue: "Two on the blocks, two on the elbows. 1 inbounds and slaps the ball to start the play.",
        pos: { 1: [425, 38], 2: H.lblock, 3: H.rblock, 4: H.lelbow, 5: H.relbow }, ball: "1" },
      { title: "Screen Down & Pop", cue: "4 screens down for 2, who pops to the corner. 5 steps back to the top as the safety. 3 holds the block with hands up.",
        pos: { 4: [365, 300], 2: [105, 150], 5: [500, 600] }, moves: { 4: "screen", 5: "fill" } },
      { title: "Pick the Picker", cue: "The defense chases 2 — so the screener (4) seals and rolls to the rim. Bounce pass, layup! Covered? Look to 2 in the corner, then 5 up top.",
        pos: { 4: [455, 200] }, ball: "4" },
      { title: "Crash the Glass", cue: "1 steps in right away and everybody crashes. Every shot goes up, we go get it — rebounds are Mission #1.",
        pos: { 1: [300, 165], 3: [575, 190], 2: [230, 190] }, moves: { 1: "fill", 2: "fill", 3: "fill" } }
    ]
  }
];

// Resolve full positions/defense for each step by carrying forward.
PLAYS.forEach((play) => {
  let pos = {};
  let def = null;
  let ball = null;
  play.resolved = play.steps.map((s) => {
    pos = { ...pos, ...(s.pos || {}) };
    def = s.def || def;
    ball = s.ball || ball;
    return { pos, def, ball };
  });
});

const pb = {
  play: PLAYS[0],
  step: 0,
  playing: !PREFERS_REDUCED,
  timer: null,
  tokens: {},
  defs: [],
  ballEl: null,
  trailsEl: null
};

// ---------------------------------------------------------------------------
// SVG HELPERS
// ---------------------------------------------------------------------------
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
  const defs = el("defs", {}, svg);
  const floor = el("linearGradient", { id: "floorGrad", x1: "0", y1: "0", x2: "1", y2: "1" }, defs);
  el("stop", { offset: "0%", "stop-color": "#0b1938" }, floor);
  el("stop", { offset: "55%", "stop-color": "#0e244d" }, floor);
  el("stop", { offset: "100%", "stop-color": "#071229" }, floor);
  const tok = el("radialGradient", { id: "tokenGrad", cx: "35%", cy: "30%", r: "75%" }, defs);
  el("stop", { offset: "0%", "stop-color": "#60a5fa" }, tok);
  el("stop", { offset: "60%", "stop-color": "#1d74f5" }, tok);
  el("stop", { offset: "100%", "stop-color": "#00539f" }, tok);
  [["cut", "#fb7185"], ["fill", "#7dd3fc"], ["dribble", "#7dd3fc"], ["pass", "#fbbf24"]].forEach(([k, c]) => {
    const m = el("marker", {
      id: `arrow-${k}`, viewBox: "0 0 10 10", refX: "7", refY: "5",
      markerWidth: "16", markerHeight: "16", markerUnits: "userSpaceOnUse", orient: "auto-start-reverse"
    }, defs);
    el("path", { d: "M 0 0 L 10 5 L 0 10 z", fill: c }, m);
  });
}

function drawHalfCourt(svg) {
  svg.setAttribute("viewBox", "0 0 1000 820");
  el("rect", { x: 0, y: 0, width: 1000, height: 820, fill: "#050c1d" }, svg);
  el("rect", { x: 50, y: 70, width: 900, height: 730, class: "c-floor" }, svg);
  el("image", { href: "assets/wildcat-mascot.png", x: 430, y: 670, width: 140, height: 140, opacity: 0.12 }, svg);
  el("rect", { x: 50, y: 70, width: 900, height: 730, class: "c-line" }, svg);
  el("rect", { x: 392, y: 70, width: 216, height: 342, class: "c-paint" }, svg);
  el("path", { d: "M 392 412 A 108 108 0 0 0 608 412", class: "c-line c-line--thin" }, svg);
  el("path", { d: "M 392 412 A 108 108 0 0 1 608 412", class: "c-line c-line--dash" }, svg);
  el("path", { d: "M 150 70 L 150 229 A 356 356 0 1 0 850 229 L 850 70", class: "c-line" }, svg);
  el("path", { d: "M 428 164 A 72 72 0 0 0 572 164", class: "c-line c-line--thin" }, svg);
  el("path", { d: "M 392 800 A 108 108 0 0 1 608 800", class: "c-line c-line--thin" }, svg);
  [190, 250, 310].forEach((y) => {
    el("line", { x1: 380, y1: y, x2: 392, y2: y, class: "c-line c-line--thin" }, svg);
    el("line", { x1: 608, y1: y, x2: 620, y2: y, class: "c-line c-line--thin" }, svg);
  });
  el("line", { x1: 446, y1: 142, x2: 554, y2: 142, class: "c-board" }, svg);
  el("line", { x1: 500, y1: 142, x2: 500, y2: 150, class: "c-board" }, svg);
  el("circle", { cx: 500, cy: 164, r: 14, class: "c-rim" }, svg);
  [H.lc, H.lw, H.top, H.rw, H.rc].forEach(([x, y]) => el("circle", { cx: x, cy: y, r: 30, class: "c-spot" }, svg));
  const t = el("text", { x: 500, y: 56, "text-anchor": "middle", "font-size": 16, class: "c-text" }, svg);
  t.textContent = "BASELINE";
}

function drawFullCourt(svg) {
  svg.setAttribute("viewBox", "0 0 1400 780");
  el("rect", { x: 0, y: 0, width: 1400, height: 780, fill: "#050c1d" }, svg);
  el("rect", { x: 42, y: 40, width: 1316, height: 700, class: "c-floor" }, svg);
  el("rect", { x: 42, y: 40, width: 1316, height: 700, class: "c-line" }, svg);
  el("line", { x1: 700, y1: 40, x2: 700, y2: 740, class: "c-line" }, svg);
  el("circle", { cx: 700, cy: 390, r: 84, class: "c-line c-line--thin", fill: "#091a3a" }, svg);
  el("image", { href: "assets/wildcat-mascot.png", x: 640, y: 330, width: 120, height: 120, opacity: 0.5 }, svg);
  // Left (our defensive) end
  el("rect", { x: 42, y: 306, width: 266, height: 168, class: "c-paint" }, svg);
  el("circle", { cx: 308, cy: 390, r: 84, class: "c-line c-line--thin" }, svg);
  el("path", { d: "M 42 120 L 173 120 A 276 276 0 1 1 173 660 L 42 660", class: "c-line" }, svg);
  el("line", { x1: 98, y1: 350, x2: 98, y2: 430, class: "c-board" }, svg);
  el("circle", { cx: 116, cy: 390, r: 12, class: "c-rim" }, svg);
  // Right (attack) end
  el("rect", { x: 1092, y: 306, width: 266, height: 168, class: "c-paint" }, svg);
  el("circle", { cx: 1092, cy: 390, r: 84, class: "c-line c-line--thin" }, svg);
  el("path", { d: "M 1358 120 L 1227 120 A 276 276 0 1 0 1227 660 L 1358 660", class: "c-line" }, svg);
  el("line", { x1: 1302, y1: 350, x2: 1302, y2: 430, class: "c-board" }, svg);
  el("circle", { cx: 1284, cy: 390, r: 12, class: "c-rim" }, svg);
  const a = el("text", { x: 371, y: 28, "text-anchor": "middle", "font-size": 15, class: "c-text" }, svg);
  a.textContent = "DEFENSIVE END";
  const b = el("text", { x: 1029, y: 28, "text-anchor": "middle", "font-size": 15, class: "c-text" }, svg);
  b.textContent = "ATTACK →";
}

// ---------------------------------------------------------------------------
// BUILD A PLAY
// ---------------------------------------------------------------------------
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
  // Only tune duration when motion is allowed (an inline duration alone would re-enable transitions).
  if (!PREFERS_REDUCED) pb.ballEl.style.transitionDuration = ballMs ? `${ballMs}ms` : "";
  place(pb.ballEl, [bp[0] + 20, bp[1] - 20]);
}

// ---------------------------------------------------------------------------
// TRAILS
// ---------------------------------------------------------------------------
function shorten([x1, y1], [x2, y2], startCut, endCut) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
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
    const segLen = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const waves = Math.max(3, Math.floor(segLen / 26));
    for (let i = 1; i < waves; i++) {
      const t = i / waves;
      const amp = i % 2 ? 9 : -9;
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
    const px = -uy * 16;
    const py = ux * 16;
    el("path", { d: `M ${b[0] + px} ${b[1] + py} L ${b[0] - px} ${b[1] - py}`, pathLength: 1, class: "trail trail--screen" }, g);
  }
}

function drawTrailsFor(i) {
  pb.trailsEl.innerHTML = "";
  if (i === 0) return;
  const prev = pb.play.resolved[i - 1];
  const cur = pb.play.resolved[i];
  const moves = pb.play.steps[i].moves || {};
  if (prev.ball !== cur.ball) drawTrail("pass", prev.pos[prev.ball], cur.pos[cur.ball]);
  Object.keys(cur.pos).forEach((id) => {
    const a = prev.pos[id];
    const b = cur.pos[id];
    if (a[0] === b[0] && a[1] === b[1]) return;
    const kept = prev.ball === id && cur.ball === id;
    drawTrail(moves[id] || (kept ? "dribble" : "cut"), a, b);
  });
}

// ---------------------------------------------------------------------------
// STEP ENGINE
// ---------------------------------------------------------------------------
function showStep(i) {
  const svg = document.getElementById("court");
  const prevIdx = Math.max(0, i - 1);
  const prev = pb.play.resolved[prevIdx];
  const cur = pb.play.resolved[i];

  // Snap to the previous step, then animate into this one.
  svg.classList.add("no-anim");
  applyState(prev);
  void svg.getBoundingClientRect();
  svg.classList.remove("no-anim");

  pb.step = i;
  requestAnimationFrame(() => {
    applyState(cur, prev.ball !== cur.ball ? 650 : 1000);
    drawTrailsFor(i);
  });
  renderStepPanel();
}

function renderStepPanel() {
  const play = pb.play;
  const step = play.steps[pb.step];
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
  }, last ? STEP_MS + 1500 : STEP_MS);
}

function setPlaying(on) {
  pb.playing = on;
  document.getElementById("btnPlay").textContent = on ? "Pause" : "Play";
  schedule();
}

function selectPlay(id, updateHash = true) {
  pb.play = PLAYS.find((p) => p.id === id) || PLAYS[0];
  document.querySelectorAll(".play-card").forEach((c) => c.setAttribute("aria-selected", String(c.dataset.play === pb.play.id)));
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
  const film = document.getElementById("btnFilm");
  film.classList.toggle("is-hidden", !pb.play.video);
  if (updateHash) history.replaceState(null, "", `#${pb.play.id}`);
  buildCourt();
  showStep(0);
  schedule();
}

// ---------------------------------------------------------------------------
// INIT
// ---------------------------------------------------------------------------
document.addEventListener("DOMContentLoaded", () => {
  const select = document.getElementById("playSelect");
  select.innerHTML = PLAYS.map((p, i) => `
    <button type="button" role="tab" class="play-card" data-play="${p.id}" aria-selected="false">
      ${p.isNew ? '<span class="play-card__new">NEW</span>' : ""}
      <span class="play-card__num">${String(i + 1).padStart(2, "0")}</span>
      <span class="play-card__name">${escapeHTML(p.name)}</span>
      <span class="play-card__tag">${escapeHTML(p.tag)}</span>
    </button>`).join("");
  select.querySelectorAll("[data-play]").forEach((btn) => btn.addEventListener("click", () => selectPlay(btn.dataset.play)));

  document.getElementById("btnPrev").addEventListener("click", () => {
    showStep(Math.max(0, pb.step - 1));
    schedule();
  });
  document.getElementById("btnNext").addEventListener("click", () => {
    showStep((pb.step + 1) % pb.play.steps.length);
    schedule();
  });
  document.getElementById("btnReplay").addEventListener("click", () => {
    showStep(0);
    setPlaying(true);
  });
  document.getElementById("btnPlay").addEventListener("click", () => setPlaying(!pb.playing));

  const dialog = document.getElementById("videoDialog");
  wireVideoDialog(dialog);
  document.getElementById("btnFilm").addEventListener("click", () => {
    if (!pb.play.video) return;
    setPlaying(false);
    openVideoDialog(dialog, pb.play.video.id, pb.play.video.title);
  });

  document.getElementById("btnPlay").textContent = pb.playing ? "Pause" : "Play";
  selectPlay(location.hash.slice(1) || PLAYS[0].id, false);
  window.addEventListener("hashchange", () => selectPlay(location.hash.slice(1), false));
});
