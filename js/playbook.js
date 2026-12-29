// ============================================================================
// PLAYBOOK — FULL-SCREEN TOUCH WHITEBOARD (MANUAL) + 4 ANIMATED PLAYS
// Controls: 1/2 vs Full Court · Rotate 90° Right · Defense (X) · Normal/Buc-ee's Ball
// ============================================================================

const SVG_NS = "http://www.w3.org/2000/svg";
const STEP_MS = 2100;

const H = {
  hoop: [500, 212], top: [500, 595],
  lw: [175, 435], rw: [825, 435], lc: [95, 145], rc: [905, 145],
  nail: [500, 412], lblock: [362, 235], rblock: [638, 235]
};

const HALF_DEF_DEFAULT = [
  [500, 515], [248, 395], [175, 200], [752, 395], [825, 200]
];

const FULL_OFF_DEFAULT = {
  1: [945, 390], 2: [1295, 82], 3: [1050, 610], 4: [1295, 698], 5: [1050, 170]
};

const FULL_DEF_DEFAULT = [
  [1020, 390], [1105, 225], [1245, 160], [1105, 555], [1245, 620]
];

const PRESS_OFF_DEFAULT = {
  1: [62, 390], 2: [315, 210], 3: [315, 570], 4: [660, 390], 5: [935, 390]
};

const PRESS_DEF_DEFAULT = [
  [145, 390], [385, 225], [385, 555], [735, 390], [1020, 390]
];

const PLAYS = [
  { id: "manual", name: "MANUAL", manual: true, court: "half" },
  {
    id: "five-out",
    name: "5-Out Pass & Cut",
    court: "half",
    steps: [
      { pos: { 5: H.top, 1: H.lw, 2: H.lc, 3: H.rw, 4: H.rc }, ball: "5", def: HALF_DEF_DEFAULT },
      { ball: "1",
        def: [[470, 505], [235, 410], [182, 210], [725, 400], [795, 215]] },
      // 5 curls toward the ball-side (left) outer paint edge, then dives under the hoop
      { pos: { 5: [500, 155] }, curves: { 5: [275, 355] },
        def: [[435, 240], [232, 412], [178, 205], [715, 405], [785, 220]] },
      // 5 loops under the rim out to the open corner while 3 & 4 fill up
      { pos: { 3: H.top, 4: H.rw, 5: H.rc }, moves: { 3: "fill", 4: "fill", 5: "fill" }, curves: { 5: [690, 118] },
        def: [[805, 205], [235, 410], [178, 202], [480, 510], [740, 395]] },
      // 1 passes to 3 at top, curls toward ball-side elbow/outer paint & under rim; 2 fills wing
      { pos: { 1: [500, 155], 2: H.lw }, ball: "3", moves: { 2: "fill" }, curves: { 1: [375, 420] },
        def: [[820, 200], [445, 235], [250, 395], [500, 515], [752, 395]] }
    ]
  },
  {
    id: "fastbreak",
    name: "Fastbreak",
    court: "full",
    // 5 rebounds & outlets to 1 -> 1 passes ahead to 3 at halfcourt -> 3 dribbles to 3pt line ->
    // flows right into 5-Out Pass & Cut with ball-side outer paint curl & under-rim fill!
    steps: [
      { pos: { 5: [165, 390], 1: [300, 210], 3: [460, 130], 2: [390, 620], 4: [310, 470] }, ball: "5",
        def: [[255, 390], [385, 240], [565, 195], [405, 485], [525, 585]] },
      { pos: { 1: [345, 185], 3: [700, 145], 2: [820, 660], 4: [640, 500], 5: [460, 390] }, ball: "1", moves: { 1: "fill", 3: "cut", 2: "cut", 4: "fill", 5: "fill" },
        def: [[590, 390], [560, 235], [840, 215], [785, 485], [950, 600]] },
      { pos: { 1: [1145, 105], 2: [1295, 698], 4: [1050, 610], 5: [840, 390] }, ball: "3", moves: { 1: "cut", 2: "cut", 4: "fill", 5: "fill" },
        def: [[960, 390], [1175, 165], [925, 200], [1100, 550], [1235, 625]] },
      // 3 dribbles from halfcourt to the 3pt wing as all 5 snap into 5-Out spacing
      { pos: { 3: [1050, 170], 1: [1295, 82], 5: [945, 390], 4: [1050, 610], 2: [1295, 698] }, ball: "3", moves: { 3: "cut", 1: "fill", 5: "fill" },
        def: [[1025, 375], [1245, 155], [1095, 225], [1115, 540], [1235, 615]] },
      // 5-Out trigger: 3 passes to 5 at top of key, curls toward ball-side outer paint & under the rim; 1 fills wing
      { pos: { 3: [1275, 390], 1: [1050, 170] }, ball: "5", moves: { 3: "cut", 1: "fill" }, curves: { 3: [1055, 345] },
        def: [[1020, 390], [1105, 225], [1205, 360], [1105, 555], [1245, 620]] },
      // 3 loops under the hoop out to the open corner
      { pos: { 3: [1295, 82] }, moves: { 3: "fill" }, curves: { 3: [1335, 235] },
        def: [[1020, 390], [1105, 225], [1245, 160], [1105, 555], [1245, 620]] }
    ]
  },
  {
    id: "zone",
    name: "Beat 2-3 w/3-Pointer",
    court: "half",
    defaultDef: true,
    // 3-Out / 2-In vs 2-3 Zone (kick-out 3-pointer):
    // Step 0: Initial setup (1 top, 2 left wing, 3 right wing, 5 left short corner, 4 right short corner).
    // Step 1: 1 passes right to 3 on the wing as top-right X steps out to guard 3.
    // Step 2: 1 fully cuts through to the hoop & fills right short corner while 4 flashes into the gap between R Elbow & R Block.
    // Step 3: 3 passes to 4 in the gap; top-right X is out on 3, bottom defenders stay wide & 5 / 1 hold wide short corners.
    // Step 4: 4 kicks out to wide-open 2 on the Left Wing for the 3-pointer.
    steps: [
      {
        pos: { 1: [500, 595], 2: [195, 470], 3: [805, 470], 5: [340, 130], 4: [660, 130] },
        ball: "1",
        def: [[405, 475], [595, 475], [275, 220], [500, 225], [725, 220]]
      },
      {
        ball: "3",
        def: [[510, 455], [730, 455], [350, 225], [525, 230], [735, 245]]
      },
      {
        // 1 fully cuts through to the rim/right short corner & fills BEFORE the pass to 4;
        // 4 flashes into the gap between R ELBOW and R BLOCK while top-right X stays out guarding 3
        pos: { 1: [665, 165], 4: [615, 330] },
        moves: { 1: "cut", 4: "cut" },
        curves: { 1: [600, 320], 4: [655, 235] },
        def: [[505, 450], [735, 455], [340, 235], [510, 255], [720, 245]]
      },
      {
        // Now 3 passes through the gap to 4 between R ELBOW & R BLOCK; top-right X is out on 3, bottom defenders stay wide, 5 & 1 hold wide short corners
        pos: { 5: [320, 170], 1: [680, 170], 2: [175, 435] },
        ball: "4",
        moves: { 5: "fill", 1: "fill", 2: "fill" },
        def: [[485, 445], [725, 445], [320, 250], [500, 275], [705, 240]]
      },
      {
        ball: "2",
        def: [[345, 445], [590, 435], [305, 265], [495, 275], [685, 250]]
      }
    ]
  },
  {
    id: "zone-layup",
    name: "Beat 2-3 w/Layup",
    court: "half",
    defaultDef: true,
    // 3-Out / 2-In vs 2-3 Zone (high-low layup):
    // Step 0-1: Same setup & pass 1 -> 3 on R WING (top-right X guards 3).
    // Step 2: 1 cuts all the way through to R CORNER (pulling right-bottom X wide) while 4 flashes between R ELBOW & R BLOCK.
    // Step 3: 3 passes to 4 in the gap; 1 fills R CORNER; 5 curls across the lane into R BLOCK behind the defense.
    // Step 4: 4 drops the pass to 5 on R BLOCK for the layup!
    steps: [
      {
        pos: { 1: [500, 595], 2: [195, 470], 3: [805, 470], 5: [340, 130], 4: [660, 130] },
        ball: "1",
        def: [[405, 475], [595, 475], [275, 220], [500, 225], [725, 220]]
      },
      {
        ball: "3",
        def: [[510, 455], [730, 455], [350, 225], [525, 230], [735, 245]]
      },
      {
        // 1 cuts all the way through and fills R CORNER; 4 flashes into gap between R ELBOW & R BLOCK
        pos: { 1: H.rc, 4: [615, 330] },
        moves: { 1: "cut", 4: "cut" },
        curves: { 1: [640, 255], 4: [655, 235] },
        def: [[505, 450], [735, 455], [340, 235], [510, 255], [775, 215]]
      },
      {
        // 3 passes to 4 in the gap; 1 holds R CORNER pulling bottom-right X wide; 5 curls into R BLOCK
        pos: { 5: [635, 225], 2: [175, 435] },
        ball: "4",
        moves: { 5: "cut", 2: "fill" },
        curves: { 5: [485, 135] },
        def: [[485, 445], [725, 445], [355, 255], [515, 290], [785, 200]]
      },
      {
        // 4 passes to 5 on R BLOCK finishing at the rim for the layup!
        pos: { 5: [565, 200] },
        ball: "5",
        moves: { 5: "cut" },
        def: [[470, 435], [705, 435], [385, 255], [520, 285], [765, 205]]
      }
    ]
  },
  {
    id: "backcut",
    name: "Backcut",
    court: "half",
    defaultDef: true,
    // Same as 5-Out Pass & Cut, except after the first pass to the wing, the wingman's next pass is a backcut to the next player!
    steps: [
      { pos: { 5: H.top, 1: H.lw, 2: H.lc, 3: H.rw, 4: H.rc }, ball: "5",
        def: [[500, 515], [248, 395], [175, 205], [752, 395], [825, 200]] },
      { ball: "1",
        def: [[475, 505], [238, 410], [185, 215], [725, 405], [805, 210]] },
      { pos: { 5: [500, 155], 3: H.top, 4: H.rw }, moves: { 3: "fill", 4: "fill" }, curves: { 5: [275, 355] },
        def: [[430, 265], [238, 415], [160, 240], [515, 515], [760, 400]] },
      { pos: { 5: H.rc, 2: [130, 260] }, moves: { 5: "fill", 2: "fill" }, curves: { 5: [690, 118] },
        def: [[815, 210], [235, 420], [182, 285], [510, 515], [760, 400]] },
      { pos: { 2: [500, 155] }, ball: "2", curves: { 2: [285, 125] },
        def: [[805, 215], [260, 410], [235, 295], [510, 495], [740, 390]] }
    ]
  },
  { id: "press", name: "Full-Court Press", manual: true, court: "full", defaultDef: true }
];

PLAYS.forEach((play) => {
  if (play.manual) return;
  let pos = {}, def = null, ball = null;
  play.resolved = play.steps.map((s) => {
    pos = { ...pos, ...(s.pos || {}) };
    def = s.def || def;
    ball = s.ball || ball;
    return { pos, def, ball };
  });
});

const pb = {
  mode: PLAYS[0],       // default: MANUAL
  court: "half",        // "half" | "full"
  rotation: 0,          // 0 | 90 | 180 | 270
  showSpots: false,
  showOff: true,
  showDef: false,
  buceesBall: false,
  step: 0,
  playing: true,
  timer: null,
  curveRafs: [],
  // Manual state (persisted per court mode during session)
  manualHalf: {
    off: { 1: [...H.top], 2: [...H.lc], 3: [...H.rw], 4: [...H.rc], 5: [...H.lw] },
    def: HALF_DEF_DEFAULT.map((p) => [...p]),
    ball: [H.top[0] + 34, H.top[1] - 28]
  },
  manualFull: {
    off: Object.fromEntries(Object.entries(FULL_OFF_DEFAULT).map(([k, v]) => [k, [...v]])),
    def: FULL_DEF_DEFAULT.map((p) => [...p]),
    ball: [FULL_OFF_DEFAULT[1][0] + 34, FULL_OFF_DEFAULT[1][1] - 28]
  },
  manualPress: {
    off: Object.fromEntries(Object.entries(PRESS_OFF_DEFAULT).map(([k, v]) => [k, [...v]])),
    def: PRESS_DEF_DEFAULT.map((p) => [...p]),
    ball: [PRESS_OFF_DEFAULT[1][0] + 34, PRESS_OFF_DEFAULT[1][1] - 28]
  },
  // Live SVG refs
  stageG: null,
  trailsG: null,
  tokens: {},
  defNodes: [],
  ballNode: null
};

function el(tag, attrs = {}, parent) {
  const node = document.createElementNS(SVG_NS, tag);
  Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, v));
  if (parent) parent.appendChild(node);
  return node;
}

function getDims() {
  return pb.court === "full" ? { w: 1400, h: 780 } : { w: 1000, h: 820 };
}

function setNodePos(node, [x, y], counterRotateText = true) {
  node.style.transform = `translate(${x}px, ${y}px)`;
  if (counterRotateText) {
    const inner = node.querySelector(".tok-upright");
    if (inner) inner.setAttribute("transform", `rotate(${-pb.rotation})`);
  }
}

function buildDefs(svg) {
  const defs = el("defs", {}, svg);

  const floor = el("linearGradient", { id: "floorGrad", x1: "0", y1: "0", x2: "1", y2: "1" }, defs);
  el("stop", { offset: "0%", "stop-color": "#e4b774" }, floor);
  el("stop", { offset: "55%", "stop-color": "#d6a056" }, floor);
  el("stop", { offset: "100%", "stop-color": "#c58b3f" }, floor);

  const pat = el("pattern", { id: "plankPat", width: 44, height: 140, patternUnits: "userSpaceOnUse" }, defs);
  el("line", { x1: 0, y1: 0, x2: 0, y2: 140, class: "c-plank" }, pat);
  el("line", { x1: 0, y1: 70, x2: 44, y2: 70, class: "c-plank" }, pat);

  const tok = el("radialGradient", { id: "tokenGrad", cx: "35%", cy: "30%", r: "75%" }, defs);
  el("stop", { offset: "0%", "stop-color": "#60a5fa" }, tok);
  el("stop", { offset: "60%", "stop-color": "#1d74f5" }, tok);
  el("stop", { offset: "100%", "stop-color": "#00539f" }, tok);

  const ballClip = el("clipPath", { id: "ballClip" }, defs);
  el("circle", { cx: 0, cy: 0, r: 17 }, ballClip);

  const hcClip = el("clipPath", { id: "halfCircleClip" }, defs);
  el("circle", { cx: 500, cy: 800, r: 104 }, hcClip);

  const pHalf = el("clipPath", { id: "paintHalfClip" }, defs);
  el("rect", { x: 394, y: 42, width: 212, height: 368 }, pHalf);

  const pFullL = el("clipPath", { id: "paintFullLeftClip" }, defs);
  el("rect", { x: 38, y: 308, width: 268, height: 164 }, pFullL);

  const pFullR = el("clipPath", { id: "paintFullRightClip" }, defs);
  el("rect", { x: 1094, y: 308, width: 268, height: 164 }, pFullR);

  const arrows = { cut: "#e11d48", fill: "#0284c7", pass: "#facc15" };
  Object.entries(arrows).forEach(([k, c]) => {
    const m = el("marker", {
      id: `arrow-${k}`, viewBox: "0 0 10 10", refX: "7", refY: "5",
      markerWidth: "16", markerHeight: "16", markerUnits: "userSpaceOnUse", orient: "auto-start-reverse"
    }, defs);
    el("path", { d: "M 0 0 L 10 5 L 0 10 z", fill: c }, m);
  });
}

function drawHalfCourt(g) {
  el("rect", { x: 0, y: 0, width: 1000, height: 820, class: "c-apron" }, g);
  el("rect", { x: 40, y: 40, width: 920, height: 760, class: "c-floor" }, g);
  el("rect", { x: 40, y: 40, width: 920, height: 760, fill: "url(#plankPat)" }, g);

  el("path", { d: "M 392 800 A 108 108 0 0 1 608 800 Z", class: "c-center-circle" }, g);
  const logoGroup = el("g", { "clip-path": "url(#halfCircleClip)" }, g);
  el("image", { href: "assets/wildcat-mascot.png", x: 422, y: 706, width: 156, height: 156, opacity: 0.94 }, logoGroup);

  el("rect", { x: 40, y: 40, width: 920, height: 760, class: "c-line" }, g);
  el("rect", { x: 392, y: 40, width: 216, height: 372, class: "c-paint" }, g);
  const paintWm = el("g", { "clip-path": "url(#paintHalfClip)" }, g);
  el("image", {
    href: "assets/wildcat-wm.png",
    x: 345, y: 120, width: 310, height: 310,
    opacity: 0.13,
    transform: "rotate(-6 500 260)"
  }, paintWm);
  el("path", { d: "M 392 412 A 108 108 0 0 0 608 412", class: "c-line c-line--thin" }, g);
  el("path", { d: "M 392 412 A 108 108 0 0 1 608 412", class: "c-line c-line--dash" }, g);
  el("path", { d: "M 135 40 L 135 195 A 365 365 0 0 0 865 195 L 865 40", class: "c-line" }, g);
  el("path", { d: "M 428 164 A 72 72 0 0 0 572 164", class: "c-line c-line--thin" }, g);
  [190, 250, 310].forEach((y) => {
    el("line", { x1: 380, y1: y, x2: 392, y2: y, class: "c-line c-line--thin" }, g);
    el("line", { x1: 608, y1: y, x2: 620, y2: y, class: "c-line c-line--thin" }, g);
  });
  el("line", { x1: 446, y1: 142, x2: 554, y2: 142, class: "c-board" }, g);
  el("line", { x1: 500, y1: 142, x2: 500, y2: 150, class: "c-board" }, g);
  el("circle", { cx: 500, cy: 164, r: 14, class: "c-rim" }, g);
}

function drawFullCourt(g) {
  el("rect", { x: 0, y: 0, width: 1400, height: 780, class: "c-apron" }, g);
  el("rect", { x: 36, y: 36, width: 1328, height: 708, class: "c-floor" }, g);
  el("rect", { x: 36, y: 36, width: 1328, height: 708, fill: "url(#plankPat)" }, g);
  el("rect", { x: 36, y: 36, width: 1328, height: 708, class: "c-line" }, g);
  el("line", { x1: 700, y1: 36, x2: 700, y2: 744, class: "c-line" }, g);
  el("circle", { cx: 700, cy: 390, r: 92, class: "c-center-circle" }, g);
  el("image", { href: "assets/wildcat-mascot.png", x: 632, y: 322, width: 136, height: 136, opacity: 0.94 }, g);

  // Left end
  el("rect", { x: 36, y: 306, width: 272, height: 168, class: "c-paint" }, g);
  const paintWmL = el("g", { "clip-path": "url(#paintFullLeftClip)" }, g);
  el("image", {
    href: "assets/wildcat-wm.png",
    x: 56, y: 270, width: 240, height: 240,
    opacity: 0.13,
    transform: "rotate(90 176 390)"
  }, paintWmL);
  el("circle", { cx: 308, cy: 390, r: 84, class: "c-line c-line--thin" }, g);
  el("path", { d: "M 36 120 L 140 120 A 270 270 0 0 1 140 660 L 36 660", class: "c-line" }, g);
  el("line", { x1: 98, y1: 350, x2: 98, y2: 430, class: "c-board" }, g);
  el("circle", { cx: 116, cy: 390, r: 12, class: "c-rim" }, g);
  // Right end
  el("rect", { x: 1092, y: 306, width: 272, height: 168, class: "c-paint" }, g);
  const paintWmR = el("g", { "clip-path": "url(#paintFullRightClip)" }, g);
  el("image", {
    href: "assets/wildcat-wm.png",
    x: 1104, y: 270, width: 240, height: 240,
    opacity: 0.13,
    transform: "rotate(-90 1224 390)"
  }, paintWmR);
  el("circle", { cx: 1092, cy: 390, r: 84, class: "c-line c-line--thin" }, g);
  el("path", { d: "M 1364 120 L 1260 120 A 270 270 0 0 0 1260 660 L 1364 660", class: "c-line" }, g);
  el("line", { x1: 1302, y1: 350, x2: 1302, y2: 430, class: "c-board" }, g);
  el("circle", { cx: 1284, cy: 390, r: 12, class: "c-rim" }, g);
}

function drawBallGraphic(g) {
  g.innerHTML = "";
  el("circle", { cx: 0, cy: 0, r: 44, class: "hit-area" }, g);

  if (pb.buceesBall) {
    // Buc-ee's red & yellow striped basketball!
    const clipped = el("g", { "clip-path": "url(#ballClip)" }, g);
    el("rect", { x: -18, y: -18, width: 36, height: 36, fill: "#dc2626" }, clipped);
    el("rect", { x: -12, y: -18, width: 8, height: 36, fill: "#facc15" }, clipped);
    el("rect", { x: 4, y: -18, width: 8, height: 36, fill: "#facc15" }, clipped);
    el("circle", { cx: 0, cy: 0, r: 17, fill: "none", stroke: "#18181b", "stroke-width": 2.4 }, g);
    el("line", { x1: -17, y1: 0, x2: 17, y2: 0, stroke: "#18181b", "stroke-width": 1.8 }, g);
    el("line", { x1: 0, y1: -17, x2: 0, y2: 17, stroke: "#18181b", "stroke-width": 1.8 }, g);
  } else {
    // Classic orange basketball
    el("circle", { cx: 0, cy: 0, r: 17, fill: "#ea580c", stroke: "#18181b", "stroke-width": 2.4 }, g);
    el("line", { x1: -17, y1: 0, x2: 17, y2: 0, stroke: "#18181b", "stroke-width": 1.8 }, g);
    el("line", { x1: 0, y1: -17, x2: 0, y2: 17, stroke: "#18181b", "stroke-width": 1.8 }, g);
    el("path", { d: "M -11 -13 Q -3 0 -11 13", fill: "none", stroke: "#18181b", "stroke-width": 1.6 }, g);
    el("path", { d: "M 11 -13 Q 3 0 11 13", fill: "none", stroke: "#18181b", "stroke-width": 1.6 }, g);
  }
}

function makeDraggable(node, getPos, setPos) {
  let activeId = null;
  let offset = [0, 0];

  const toStagePoint = (e) => {
    const svg = document.getElementById("court");
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const ctm = pb.stageG.getScreenCTM();
    if (!ctm) return [0, 0];
    const p = pt.matrixTransform(ctm.inverse());
    return [p.x, p.y];
  };

  node.addEventListener("pointerdown", (e) => {
    if (!pb.mode.manual) return;
    e.preventDefault();
    activeId = e.pointerId;
    node.setPointerCapture(activeId);
    node.classList.add("is-dragging");
    const [px, py] = toStagePoint(e);
    const [cx, cy] = getPos();
    offset = [cx - px, cy - py];
  });

  node.addEventListener("pointermove", (e) => {
    if (activeId !== e.pointerId || !pb.mode.manual) return;
    e.preventDefault();
    const { w, h } = getDims();
    const [px, py] = toStagePoint(e);
    const nx = Math.max(36, Math.min(w - 36, px + offset[0]));
    const ny = Math.max(36, Math.min(h - 36, py + offset[1]));
    setPos([nx, ny]);
    setNodePos(node, [nx, ny]);
  });

  const endDrag = (e) => {
    if (activeId !== e.pointerId) return;
    activeId = null;
    node.classList.remove("is-dragging");
  };
  node.addEventListener("pointerup", endDrag);
  node.addEventListener("pointercancel", endDrag);
}

const HALF_SPOT_LABELS = [
  {
    name: "TOP OF KEY", dot: H.top, lbl: [500, 638], color: "#d97706",
    zone: "M 429 558 A 370 370 0 0 0 571 558 L 594 681 A 495 495 0 0 1 406 681 Z"
  },
  {
    name: "L SLOT", dot: [322, 558], lbl: [315, 602], color: "#3b82f6",
    zone: "M 304 509 A 370 370 0 0 0 417 555 L 389 677 A 495 495 0 0 1 238 615 Z"
  },
  {
    name: "R SLOT", dot: [678, 558], lbl: [685, 602], color: "#3b82f6",
    zone: "M 696 509 A 370 370 0 0 1 583 555 L 611 677 A 495 495 0 0 0 762 615 Z"
  },
  {
    name: "L WING", dot: H.lw, lbl: [155, 482], color: "#84cc16",
    zone: "M 152 322 A 370 370 0 0 0 293 502 L 223 605 L 44 515 L 44 295 Z"
  },
  {
    name: "R WING", dot: H.rw, lbl: [845, 482], color: "#84cc16",
    zone: "M 848 322 A 370 370 0 0 1 707 502 L 777 605 L 956 515 L 956 295 Z"
  },
  {
    name: "L CORNER", dot: H.lc, lbl: [92, 92], color: "#14b8a6",
    zone: "M 42 42 L 132 42 L 132 238 L 42 238 Z"
  },
  {
    name: "R CORNER", dot: H.rc, lbl: [908, 92], color: "#14b8a6",
    zone: "M 868 42 L 958 42 L 958 238 L 868 238 Z"
  },
  {
    name: "L DUNKER", dot: [320, 145], lbl: [295, 96], color: "#ef4444",
    zone: "M 145 44 L 386 44 L 386 184 L 220 184 Z"
  },
  {
    name: "R DUNKER", dot: [680, 145], lbl: [705, 96], color: "#ef4444",
    zone: "M 614 44 L 855 44 L 780 184 L 614 184 Z"
  },
  {
    name: "L BLOCK", dot: H.lblock, lbl: [332, 235], color: "#0d9488",
    zone: "M 275 190 L 388 190 L 388 278 L 275 278 Z"
  },
  {
    name: "R BLOCK", dot: H.rblock, lbl: [668, 235], color: "#0d9488",
    zone: "M 612 190 L 725 190 L 725 278 L 612 278 Z"
  },
  {
    name: "L MIDPOST", dot: [350, 324], lbl: [332, 324], color: "#f97316",
    zone: "M 275 282 L 388 282 L 388 366 L 275 366 Z"
  },
  {
    name: "R MIDPOST", dot: [650, 324], lbl: [668, 324], color: "#f97316",
    zone: "M 612 282 L 725 282 L 725 366 L 612 366 Z"
  },
  {
    name: "L ELBOW", dot: [394, 412], lbl: [342, 412], color: "#64748b",
    zone: "M 285 370 L 418 370 L 418 454 L 285 454 Z"
  },
  {
    name: "R ELBOW", dot: [606, 412], lbl: [658, 412], color: "#64748b",
    zone: "M 582 370 L 715 370 L 715 454 L 582 454 Z"
  },
  {
    name: "NAIL / FT", dot: H.nail, lbl: [500, 456], color: "#a855f7",
    zone: "M 422 408 A 78 78 0 0 0 578 408 Z"
  },
  {
    name: "UNDER HOOP", dot: [500, 200], lbl: [500, 114], color: "#eab308",
    zone: "M 428 148 L 428 164 A 72 72 0 0 0 572 164 L 572 148 Z"
  }
];

const FULL_RIGHT_SPOTS = [
  {
    name: "TOP OF KEY", dot: [945, 390], lbl: [926, 390], color: "#d97706",
    zone: "M 994 324 A 274 274 0 0 0 994 456 L 905 479 A 366 366 0 0 1 905 301 Z"
  },
  {
    name: "L SLOT", dot: [978, 265], lbl: [945, 242], color: "#3b82f6",
    zone: "M 1036 233 A 274 274 0 0 0 997 314 L 908 289 A 366 366 0 0 1 960 180 Z"
  },
  {
    name: "R SLOT", dot: [978, 515], lbl: [945, 538], color: "#3b82f6",
    zone: "M 1036 547 A 274 274 0 0 1 997 466 L 908 491 A 366 366 0 0 0 960 600 Z"
  },
  {
    name: "L WING", dot: [1050, 170], lbl: [1055, 130], color: "#84cc16",
    zone: "M 1194 124 A 274 274 0 0 0 1041 225 L 968 170 L 1035 40 L 1194 40 Z"
  },
  {
    name: "R WING", dot: [1050, 610], lbl: [1055, 650], color: "#84cc16",
    zone: "M 1194 656 A 274 274 0 0 1 1041 555 L 968 610 L 1035 740 L 1194 740 Z"
  },
  {
    name: "L CORNER", dot: [1295, 78], lbl: [1292, 58], color: "#14b8a6",
    zone: "M 1202 38 L 1362 38 L 1362 117 L 1202 117 Z"
  },
  {
    name: "R CORNER", dot: [1295, 702], lbl: [1292, 722], color: "#14b8a6",
    zone: "M 1202 663 L 1362 663 L 1362 742 L 1202 742 Z"
  },
  {
    name: "L DUNKER", dot: [1270, 215], lbl: [1304, 186], color: "#ef4444",
    zone: "M 1248 175 L 1360 126 L 1360 302 L 1248 302 Z"
  },
  {
    name: "R DUNKER", dot: [1270, 565], lbl: [1304, 594], color: "#ef4444",
    zone: "M 1248 605 L 1360 654 L 1360 478 L 1248 478 Z"
  },
  {
    name: "L ELBOW", dot: [1092, 306], lbl: [1084, 272], color: "#64748b",
    zone: "M 1058 232 L 1128 232 L 1128 326 L 1058 326 Z"
  },
  {
    name: "NAIL / FT", dot: [1092, 390], lbl: [1046, 390], color: "#a855f7",
    zone: "M 1096 330 A 60 60 0 0 0 1096 450 Z"
  },
  {
    name: "R ELBOW", dot: [1092, 474], lbl: [1084, 508], color: "#64748b",
    zone: "M 1058 454 L 1128 454 L 1128 548 L 1058 548 Z"
  },
  {
    name: "L MIDPOST", dot: [1158, 298], lbl: [1158, 240], color: "#f97316",
    zone: "M 1132 228 L 1188 228 L 1188 302 L 1132 302 Z"
  },
  {
    name: "R MIDPOST", dot: [1158, 482], lbl: [1158, 540], color: "#f97316",
    zone: "M 1132 478 L 1188 478 L 1188 552 L 1132 552 Z"
  },
  {
    name: "L BLOCK", dot: [1225, 290], lbl: [1220, 272], color: "#0d9488",
    zone: "M 1192 228 L 1244 228 L 1244 302 L 1192 302 Z"
  },
  {
    name: "R BLOCK", dot: [1225, 490], lbl: [1220, 508], color: "#0d9488",
    zone: "M 1192 478 L 1244 478 L 1244 552 L 1192 552 Z"
  },
  {
    name: "UNDER HOOP", dot: [1258, 390], lbl: [1252, 390], color: "#eab308",
    zone: "M 1298 338 L 1284 338 A 52 52 0 0 0 1284 442 L 1298 442 Z"
  }
];

const FULL_MIDCOURT_SPOTS = [
  {
    name: "L OUTLET", dot: [535, 150], lbl: [535, 108], color: "#06b6d4",
    zone: "M 472 58 L 610 58 L 610 218 L 472 218 Z"
  },
  {
    name: "R OUTLET", dot: [535, 630], lbl: [535, 672], color: "#06b6d4",
    zone: "M 472 562 L 610 562 L 610 722 L 472 722 Z"
  },
  {
    name: "L SIDELINE", dot: [700, 118], lbl: [700, 78], color: "#ec4899",
    zone: "M 624 44 L 776 44 L 776 196 L 624 196 Z"
  },
  {
    name: "R SIDELINE", dot: [700, 662], lbl: [700, 702], color: "#ec4899",
    zone: "M 624 584 L 776 584 L 776 736 L 624 736 Z"
  },
  {
    name: "L FILL LANE", dot: [865, 150], lbl: [858, 108], color: "#10b981",
    zone: "M 790 58 L 928 58 L 928 218 L 790 218 Z"
  },
  {
    name: "R FILL LANE", dot: [865, 630], lbl: [858, 672], color: "#10b981",
    zone: "M 790 562 L 928 562 L 928 722 L 790 722 Z"
  }
];

const FULL_HALFCOURT_ZONE = {
  color: "#38bdf8",
  zone: "M 700 266 A 124 124 0 1 0 700 514 A 124 124 0 1 0 700 266 Z M 700 296 A 94 94 0 1 1 700 484 A 94 94 0 1 1 700 296 Z"
};

function drawSpotsLayer(parent) {
  // Transparent dashed circles are ALWAYS visible on every spot (half court + both ends & midcourt of full court)
  const dotsLayer = el("g", { id: "spotCirclesLayer" }, parent);
  // Spot name pills toggle cleanly on/off with the SPOTS switch
  const layer = el("g", { id: "spotsLayer", style: pb.showSpots ? "" : "display:none" }, parent);

  const drawLabel = (name, lx, ly, compact = false, borderColor = null) => {
    const g = el("g", { transform: `translate(${lx}, ${ly}) rotate(${-pb.rotation})` }, layer);
    const fs = compact ? 10 : 13.5;
    const h = compact ? 20 : 26;
    const padX = Math.max(compact ? 54 : 76, name.length * (compact ? 6.6 : 9.2) + (compact ? 12 : 16));
    const pillAttrs = {
      x: -padX / 2,
      y: -h / 2,
      width: padX,
      height: h,
      rx: h / 2,
      class: "spot-pill"
    };
    if (borderColor) pillAttrs.style = `stroke:${borderColor}`;
    el("rect", pillAttrs, g);
    const t = el("text", { x: 0, y: 0.5, class: "spot-label", style: compact ? `font-size:${fs}px` : "" }, g);
    t.textContent = name;
  };

  if (pb.court === "full") {
    // Translucent colorful court-zone polygons on right half, mirrored left half, and midcourt
    const zonesGroup = el("g", { id: "spotZonesGroup" }, layer);
    const leftZones = el("g", { id: "fullLeftZones", transform: "translate(1400, 0) scale(-1, 1)" }, zonesGroup);
    const rightZones = el("g", { id: "fullRightZones" }, zonesGroup);
    FULL_RIGHT_SPOTS.forEach(({ zone, color }) => {
      if (!zone) return;
      el("path", { d: zone, fill: color, stroke: color, class: "spot-zone" }, rightZones);
      el("path", { d: zone, fill: color, stroke: color, class: "spot-zone" }, leftZones);
    });
    FULL_MIDCOURT_SPOTS.forEach(({ zone, color }) => {
      if (!zone) return;
      el("path", { d: zone, fill: color, stroke: color, class: "spot-zone" }, zonesGroup);
    });
    el("path", {
      d: FULL_HALFCOURT_ZONE.zone,
      fill: FULL_HALFCOURT_ZONE.color,
      stroke: FULL_HALFCOURT_ZONE.color,
      "fill-rule": "evenodd",
      class: "spot-zone"
    }, zonesGroup);

    FULL_RIGHT_SPOTS.forEach(({ name, dot: [dx, dy], lbl: [lx, ly], color }) => {
      el("circle", { cx: dx, cy: dy, r: 22, class: "c-spot" }, dotsLayer);
      el("circle", { cx: 1400 - dx, cy: dy, r: 22, class: "c-spot" }, dotsLayer);
      drawLabel(name, lx, ly, true, color);
    });
    FULL_MIDCOURT_SPOTS.forEach(({ name, dot: [dx, dy], lbl: [lx, ly], color }) => {
      el("circle", { cx: dx, cy: dy, r: 22, class: "c-spot" }, dotsLayer);
      drawLabel(name, lx, ly, true, color);
    });
    drawLabel("HALFCOURT", 700, 502, true, FULL_HALFCOURT_ZONE.color);
    return;
  }

  // Translucent colorful court-zone polygons rendered beneath spot label pills
  const zonesGroup = el("g", { id: "spotZonesGroup" }, layer);
  HALF_SPOT_LABELS.forEach(({ zone, color }) => {
    if (!zone) return;
    el("path", { d: zone, fill: color, stroke: color, class: "spot-zone" }, zonesGroup);
  });

  HALF_SPOT_LABELS.forEach(({ name, dot: [dx, dy], lbl: [lx, ly], color }) => {
    el("circle", { cx: dx, cy: dy, r: 28, class: "c-spot" }, dotsLayer);
    drawLabel(name, lx, ly, false, color);
  });
}

function renderCourt() {
  const svg = document.getElementById("court");
  svg.innerHTML = "";
  buildDefs(svg);

  const { w, h } = getDims();
  const rot = pb.rotation;
  const vbW = rot === 90 || rot === 270 ? h : w;
  const vbH = rot === 90 || rot === 270 ? w : h;
  svg.setAttribute("viewBox", `0 0 ${vbW} ${vbH}`);

  let transform = "";
  if (rot === 90) transform = `translate(${h}, 0) rotate(90)`;
  else if (rot === 180) transform = `translate(${w}, ${h}) rotate(180)`;
  else if (rot === 270) transform = `translate(0, ${w}) rotate(270)`;

  const stage = el("g", transform ? { transform } : {}, svg);
  pb.stageG = stage;

  if (pb.court === "full") drawFullCourt(stage);
  else drawHalfCourt(stage);

  drawSpotsLayer(stage);
  pb.trailsG = el("g", {}, stage);
  pb.trailsG.style.display = pb.showOff ? "" : "none";
  const defLayer = el("g", { id: "defLayer" }, stage);
  const offLayer = el("g", { id: "offLayer" }, stage);
  const ballLayer = el("g", { id: "ballLayer" }, stage);
  offLayer.style.display = pb.showOff ? "" : "none";
  ballLayer.style.display = pb.showOff ? "" : "none";

  const isManual = !!pb.mode.manual;
  const mState = pb.court === "full"
    ? (pb.mode.id === "press" ? pb.manualPress : pb.manualFull)
    : pb.manualHalf;

  // Build 5 bold X defenders
  pb.defNodes = [];
  for (let i = 0; i < 5; i++) {
    const g = el("g", { class: `pb-token ${isManual ? "is-manual" : ""}` }, defLayer);
    el("circle", { cx: 0, cy: 0, r: 46, class: "hit-area" }, g);
    const up = el("g", { class: "tok-upright" }, g);
    el("line", { x1: -16, y1: -16, x2: 16, y2: 16, class: "def-x-outline" }, up);
    el("line", { x1: 16, y1: -16, x2: -16, y2: 16, class: "def-x-outline" }, up);
    el("line", { x1: -16, y1: -16, x2: 16, y2: 16, class: "def-x" }, up);
    el("line", { x1: 16, y1: -16, x2: -16, y2: 16, class: "def-x" }, up);
    makeDraggable(g, () => mState.def[i], (pt) => { mState.def[i] = pt; });
    pb.defNodes.push(g);
  }
  defLayer.style.display = pb.showDef ? "" : "none";

  // Build 5 numbered offensive circles (1–5)
  pb.tokens = {};
  for (let n = 1; n <= 5; n++) {
    const key = String(n);
    const g = el("g", { class: `pb-token ${isManual ? "is-manual" : ""}` }, offLayer);
    el("circle", { cx: 0, cy: 0, r: 48, class: "hit-area" }, g);
    el("circle", { cx: 0, cy: 0, r: 34, class: "tok-ring" }, g);
    el("circle", { cx: 0, cy: 0, r: 28, class: "tok-circle" }, g);
    const up = el("g", { class: "tok-upright" }, g);
    const txt = el("text", { x: 0, y: 1, class: "tok-num" }, up);
    txt.textContent = key;
    makeDraggable(g, () => mState.off[key], (pt) => { mState.off[key] = pt; });
    pb.tokens[key] = g;
  }

  // Build basketball
  const bg = el("g", { class: `pb-token ${isManual ? "is-manual" : ""}` }, ballLayer);
  drawBallGraphic(bg);
  makeDraggable(bg, () => mState.ball, (pt) => { mState.ball = pt; });
  pb.ballNode = bg;

  if (isManual) {
    Object.entries(mState.off).forEach(([k, pt]) => setNodePos(pb.tokens[k], pt));
    mState.def.forEach((pt, i) => setNodePos(pb.defNodes[i], pt));
    setNodePos(pb.ballNode, mState.ball, false);
  } else {
    applyStep(pb.step);
  }
}

function cancelCurveAnims() {
  pb.curveRafs.forEach((id) => cancelAnimationFrame(id));
  pb.curveRafs = [];
}

function animateNodeAlongCurve(node, p1, ctrl, p2, duration = 680) {
  node.classList.add("is-dragging"); // temporarily disable CSS linear transform transition
  const start = performance.now();
  const step = (now) => {
    const raw = Math.min(1, (now - start) / duration);
    // Smooth cubic ease-out matching CSS transition
    const t = 1 - Math.pow(1 - raw, 3);
    const inv = 1 - t;
    const x = inv * inv * p1[0] + 2 * inv * t * ctrl[0] + t * t * p2[0];
    const y = inv * inv * p1[1] + 2 * inv * t * ctrl[1] + t * t * p2[1];
    setNodePos(node, [x, y]);
    if (raw < 1) {
      pb.curveRafs.push(requestAnimationFrame(step));
    } else {
      node.classList.remove("is-dragging");
    }
  };
  pb.curveRafs.push(requestAnimationFrame(step));
}

function mapPlayPoint(pt, playCourt, activeCourt) {
  if (!pt || playCourt === activeCourt) return pt;
  const [x, y] = pt;
  if (playCourt === "half" && activeCourt === "full") {
    // Map half-court (baseline y=40, FT y=412, width 920) -> full-court right offensive half (baseline x=1364, FT x=1092, width 708)
    const fx = 1364 - (y - 40) * (272 / 372);
    const fy = 390 + (x - 500) * (708 / 920);
    return [Math.round(fx), Math.round(fy)];
  }
  // Map full-court (x: 36..1364, y: 36..744) -> half-court (y: 800..40, x: 40..960)
  const hx = 500 + (y - 390) * (920 / 708);
  const hy = 40 + ((1364 - x) / 1328) * 760;
  return [Math.round(hx), Math.round(hy)];
}

function drawTrails(prev, cur, stepObj) {
  pb.trailsG.innerHTML = "";
  if (!prev) return;
  const playCourt = pb.mode.court;
  const map = (pt) => mapPlayPoint(pt, playCourt, pb.court);
  const moves = stepObj.moves || {};
  const curves = stepObj.curves || {};

  Object.entries(cur.pos).forEach(([id, rawP2]) => {
    const rawP1 = prev.pos[id];
    if (!rawP1 || (rawP1[0] === rawP2[0] && rawP1[1] === rawP2[1])) return;
    const p1 = map(rawP1);
    const [x2, y2] = map(rawP2);
    const kind = moves[id] || "cut";
    if (curves[id]) {
      const [cx, cy] = map(curves[id]);
      el("path", {
        d: `M ${p1[0]} ${p1[1]} Q ${cx} ${cy} ${x2} ${y2}`,
        class: `tr-${kind}`,
        "marker-end": `url(#arrow-${kind})`
      }, pb.trailsG);
    } else {
      el("line", {
        x1: p1[0], y1: p1[1], x2, y2,
        class: `tr-${kind}`,
        "marker-end": `url(#arrow-${kind})`
      }, pb.trailsG);
    }
  });

  if (prev.ball && cur.ball && prev.ball !== cur.ball) {
    const a = map(prev.pos[prev.ball]);
    const b = map(cur.pos[cur.ball]);
    if (a && b) {
      el("line", {
        x1: a[0], y1: a[1], x2: b[0], y2: b[1],
        class: "tr-pass",
        "marker-end": "url(#arrow-pass)"
      }, pb.trailsG);
    }
  }
}

function applyStep(idx) {
  if (pb.mode.manual) return;
  cancelCurveAnims();
  const total = pb.mode.steps.length;
  pb.step = ((idx % total) + total) % total;
  const cur = pb.mode.resolved[pb.step];
  const prev = pb.step > 0 ? pb.mode.resolved[pb.step - 1] : null;
  const stepObj = pb.mode.steps[pb.step];
  const curves = stepObj.curves || {};
  const playCourt = pb.mode.court;
  const map = (pt) => mapPlayPoint(pt, playCourt, pb.court);

  drawTrails(prev, cur, stepObj);

  Object.entries(cur.pos).forEach(([k, rawPt]) => {
    const node = pb.tokens[k];
    if (!node) return;
    const pt = map(rawPt);
    if (prev && curves[k] && prev.pos[k]) {
      animateNodeAlongCurve(node, map(prev.pos[k]), map(curves[k]), pt);
    } else {
      node.classList.remove("is-dragging");
      setNodePos(node, pt);
    }
  });

  const defs = cur.def
    ? cur.def.map(map)
    : (pb.court === "full" ? FULL_DEF_DEFAULT : HALF_DEF_DEFAULT);
  pb.defNodes.forEach((node, i) => {
    if (defs[i]) setNodePos(node, defs[i]);
  });

  if (cur.ball && cur.pos[cur.ball]) {
    const [bx, by] = map(cur.pos[cur.ball]);
    setNodePos(pb.ballNode, [bx + 26, by - 24], false);
  }
}

function stopTimer() {
  cancelCurveAnims();
  if (pb.timer) {
    clearInterval(pb.timer);
    pb.timer = null;
  }
}

function startTimer() {
  stopTimer();
  if (pb.mode.manual || !pb.playing) return;
  pb.timer = setInterval(() => applyStep(pb.step + 1), STEP_MS);
}

function syncToolbar() {
  document.getElementById("courtToggleLabel").textContent = pb.court === "full" ? "FULL" : "1/2";
  document.getElementById("btnCourtToggle").setAttribute("aria-pressed", String(pb.court === "full"));
  const spotsBtn = document.getElementById("btnSpots");
  if (spotsBtn) {
    spotsBtn.setAttribute("aria-pressed", String(pb.showSpots));
    spotsBtn.setAttribute("aria-checked", String(pb.showSpots));
  }
  const offBtn = document.getElementById("btnOffense");
  if (offBtn) {
    offBtn.setAttribute("aria-pressed", String(pb.showOff));
    offBtn.setAttribute("aria-checked", String(pb.showOff));
  }
  const defBtn = document.getElementById("btnDefense");
  defBtn.setAttribute("aria-pressed", String(pb.showDef));
  defBtn.setAttribute("aria-checked", String(pb.showDef));
  document.getElementById("btnBall").setAttribute("aria-pressed", String(pb.buceesBall));
  const sw = document.getElementById("ballSwatch");
  sw.className = `ball-swatch ${pb.buceesBall ? "ball-swatch--bucees" : "ball-swatch--normal"}`;

  const bar = document.getElementById("playbackBar");
  bar.classList.toggle("is-hidden", !!pb.mode.manual);
  document.getElementById("btnPlay").textContent = pb.playing ? "Pause" : "Play";

  document.querySelectorAll(".pb-mode-btn").forEach((b) => {
    const active = b.dataset.id === pb.mode.id;
    b.classList.toggle("is-active", active);
    b.setAttribute("aria-selected", String(active));
  });
}

function selectMode(id) {
  const found = PLAYS.find((p) => p.id === id) || PLAYS[0];
  pb.mode = found;
  pb.step = 0;
  if (found.court) pb.court = found.court;
  if (typeof found.defaultDef === "boolean") pb.showDef = found.defaultDef;
  if (!found.manual) {
    pb.playing = true;
  }
  syncToolbar();
  renderCourt();
  startTimer();
}

document.addEventListener("DOMContentLoaded", () => {
  const sel = document.getElementById("playSelect");
  PLAYS.forEach((p) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.role = "tab";
    btn.className = "pb-mode-btn";
    btn.dataset.id = p.id;
    btn.textContent = p.name;
    btn.addEventListener("click", () => selectMode(p.id));
    sel.appendChild(btn);
  });

  // 1. Half / Full Court toggle (keeps current play running on the newly selected court)
  document.getElementById("btnCourtToggle").addEventListener("click", () => {
    pb.court = pb.court === "half" ? "full" : "half";
    syncToolbar();
    renderCourt();
    if (!pb.mode.manual && pb.playing) startTimer();
  });

  // 2. Rotate 90° Right
  document.getElementById("btnRotate").addEventListener("click", () => {
    pb.rotation = (pb.rotation + 90) % 360;
    renderCourt();
  });

  // 3. Court Spot Circles & Labels On/Off
  document.getElementById("btnSpots")?.addEventListener("click", () => {
    pb.showSpots = !pb.showSpots;
    syncToolbar();
    const layer = document.getElementById("spotsLayer");
    if (layer) layer.style.display = pb.showSpots ? "" : "none";
  });

  // 4. Offense On/Off
  document.getElementById("btnOffense")?.addEventListener("click", () => {
    pb.showOff = !pb.showOff;
    syncToolbar();
    const disp = pb.showOff ? "" : "none";
    const offL = document.getElementById("offLayer");
    const ballL = document.getElementById("ballLayer");
    if (offL) offL.style.display = disp;
    if (ballL) ballL.style.display = disp;
    if (pb.trailsG) pb.trailsG.style.display = disp;
  });

  // 5. Defense On/Off
  document.getElementById("btnDefense").addEventListener("click", () => {
    pb.showDef = !pb.showDef;
    syncToolbar();
    const layer = document.getElementById("defLayer");
    if (layer) layer.style.display = pb.showDef ? "" : "none";
  });

  // 4. Normal Ball vs Buc-ee's Ball
  document.getElementById("btnBall").addEventListener("click", () => {
    pb.buceesBall = !pb.buceesBall;
    syncToolbar();
    if (pb.ballNode) drawBallGraphic(pb.ballNode);
  });

  // 5. Full-Screen Court Mode (hides site header & playbook toolbar)
  const fsBtn = document.getElementById("btnFullscreen");
  const fsExitBtn = document.getElementById("btnExitFullscreen");
  const setFullscreen = (on) => {
    document.body.classList.toggle("is-court-fullscreen", on);
    if (fsBtn) fsBtn.setAttribute("aria-pressed", String(on));
  };
  fsBtn?.addEventListener("click", () => {
    setFullscreen(!document.body.classList.contains("is-court-fullscreen"));
  });
  fsExitBtn?.addEventListener("click", () => setFullscreen(false));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && document.body.classList.contains("is-court-fullscreen")) {
      setFullscreen(false);
    }
  });

  // Animated playback controls
  document.getElementById("btnPrev").addEventListener("click", () => {
    pb.playing = false;
    stopTimer();
    applyStep(pb.step - 1);
    syncToolbar();
  });
  document.getElementById("btnNext").addEventListener("click", () => {
    pb.playing = false;
    stopTimer();
    applyStep(pb.step + 1);
    syncToolbar();
  });
  document.getElementById("btnPlay").addEventListener("click", () => {
    pb.playing = !pb.playing;
    syncToolbar();
    if (pb.playing) startTimer();
    else stopTimer();
  });
  document.getElementById("btnReplay").addEventListener("click", () => {
    pb.playing = true;
    applyStep(0);
    syncToolbar();
    startTimer();
  });

  const hash = location.hash.replace("#", "");
  selectMode(PLAYS.some((p) => p.id === hash) ? hash : "manual");
});
