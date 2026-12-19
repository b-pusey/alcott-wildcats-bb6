// ============================================================================
// ALCOTT WILDCATS — 3D PLAYER GEAR CATALOG & PER-PLAYER STORAGE
// Shared by public roster.html and hidden coach/player.html
// ============================================================================

export const GEAR_STORAGE_KEY = "wildcats_player_fits_v1";

export const JERSEYS = [
  {
    id: "royal",
    label: "Home Royal",
    base: "#00539f",
    stripe: "#38bdf8",
    trim: "#fbbf24",
    text: "#ffffff",
    textOutline: "#041633",
    swatch: "linear-gradient(135deg, #00539f 55%, #38bdf8 100%)"
  },
  {
    id: "white",
    label: "Away Ice",
    base: "#f1f5f9",
    stripe: "#00539f",
    trim: "#38bdf8",
    text: "#00539f",
    textOutline: "#0b1938",
    swatch: "linear-gradient(135deg, #f8fafc 58%, #00539f 100%)"
  },
  {
    id: "blackout",
    label: "Blackout",
    base: "#0b1224",
    stripe: "#1d74f5",
    trim: "#38bdf8",
    text: "#38bdf8",
    textOutline: "#020617",
    swatch: "linear-gradient(135deg, #0b1224 58%, #38bdf8 100%)"
  },
  {
    id: "gold",
    label: "Wildcat Gold",
    base: "#eab308",
    stripe: "#0b1938",
    trim: "#061026",
    text: "#061026",
    textOutline: "#fef9c3",
    swatch: "linear-gradient(135deg, #fbbf24 58%, #0b1938 100%)"
  }
];

export const SHORTS = [
  { id: "match", label: "Match Kit", swatch: "conic-gradient(#00539f, #38bdf8, #fbbf24, #00539f)" },
  { id: "royal", label: "Royal Blue", base: "#00539f", stripe: "#38bdf8", trim: "#fbbf24", swatch: "#00539f" },
  { id: "white", label: "Ice White", base: "#f1f5f9", stripe: "#00539f", trim: "#38bdf8", swatch: "#f1f5f9" },
  { id: "black", label: "Midnight", base: "#0b1224", stripe: "#38bdf8", trim: "#1d74f5", swatch: "#0b1224" },
  { id: "gold", label: "Gold Rush", base: "#eab308", stripe: "#061026", trim: "#ffffff", swatch: "#eab308" }
];

export const KICKS = [
  {
    id: "wildcat-blue",
    label: "Wildcat 1s",
    upper: "#00539f",
    accent: "#38bdf8",
    midsole: "#f8fafc",
    sole: "#38bdf8",
    laces: "#ffffff",
    swatch: "linear-gradient(135deg, #00539f 50%, #38bdf8 100%)"
  },
  {
    id: "gold-trophy",
    label: "Gold Trophy",
    upper: "#f59e0b",
    accent: "#0b1938",
    midsole: "#ffffff",
    sole: "#fbbf24",
    laces: "#0b1938",
    swatch: "linear-gradient(135deg, #fbbf24 50%, #0b1938 100%)"
  },
  {
    id: "ice-frost",
    label: "Ice Frost",
    upper: "#e2e8f0",
    accent: "#38bdf8",
    midsole: "#ffffff",
    sole: "#0284c7",
    laces: "#38bdf8",
    swatch: "linear-gradient(135deg, #f8fafc 50%, #38bdf8 100%)"
  },
  {
    id: "crimson-bolt",
    label: "Crimson Bolt",
    upper: "#dc2626",
    accent: "#fbbf24",
    midsole: "#f8fafc",
    sole: "#991b1b",
    laces: "#ffffff",
    swatch: "linear-gradient(135deg, #dc2626 50%, #fbbf24 100%)"
  },
  {
    id: "stealth-ops",
    label: "Stealth Ops",
    upper: "#111827",
    accent: "#38bdf8",
    midsole: "#1f2937",
    sole: "#38bdf8",
    laces: "#38bdf8",
    swatch: "linear-gradient(135deg, #111827 55%, #38bdf8 100%)"
  },
  {
    id: "volt-strike",
    label: "Volt Strike",
    upper: "#1e293b",
    accent: "#a3e635",
    midsole: "#f8fafc",
    sole: "#84cc16",
    laces: "#a3e635",
    swatch: "linear-gradient(135deg, #1e293b 50%, #a3e635 100%)"
  }
];

export const SOCKS = [
  { id: "white", label: "White", base: "#f8fafc", stripe: "#00539f", swatch: "#f8fafc" },
  { id: "black", label: "Black", base: "#0f172a", stripe: "#38bdf8", swatch: "#0f172a" },
  { id: "royal", label: "Royal", base: "#00539f", stripe: "#fbbf24", swatch: "#00539f" },
  { id: "gold", label: "Gold", base: "#eab308", stripe: "#061026", swatch: "#eab308" }
];

export const HEADGEAR = [
  { id: "none", label: "None" },
  { id: "headband", label: "Headband" },
  { id: "tieband", label: "Tie Band" },
  { id: "goggles", label: "Rec Specs" }
];

export const ARM_SLEEVES = [
  { id: "none", label: "None" },
  { id: "left", label: "Left Arm" },
  { id: "right", label: "Right Arm" },
  { id: "both", label: "Both Arms" }
];

export const LEG_GEAR = [
  { id: "none", label: "None" },
  { id: "tights", label: "Full Tights" },
  { id: "one-leg", label: "One-Leg" },
  { id: "kneepads", label: "Knee Pads" }
];

export const ACCENT_COLORS = [
  { id: "white", label: "White", hex: "#f8fafc" },
  { id: "royal", label: "Royal", hex: "#00539f" },
  { id: "cyan", label: "Cyan", hex: "#38bdf8" },
  { id: "gold", label: "Gold", hex: "#fbbf24" },
  { id: "black", label: "Black", hex: "#0f172a" }
];

export const BALL_MODES = [
  { id: "hip", label: "Hip Hold" },
  { id: "spin", label: "Finger Spin" },
  { id: "none", label: "Hands Free" }
];

export const SKIN_TONES = [
  { id: "light", label: "Light", hex: "#f1c7a6" },
  { id: "fair", label: "Warm", hex: "#e0ac84" },
  { id: "tan", label: "Tan", hex: "#c68b59" },
  { id: "bronze", label: "Bronze", hex: "#9d6239" },
  { id: "deep", label: "Deep", hex: "#6b3e24" }
];

export const HAIR_STYLES = [
  { id: "fade", label: "High Fade" },
  { id: "curly", label: "Curly Top" },
  { id: "spiky", label: "Spiky" },
  { id: "flow", label: "Hoops Flow" },
  { id: "locs", label: "Locs" },
  { id: "buzz", label: "Buzz" }
];

export const HAIR_COLORS = [
  { id: "black", label: "Jet Black", hex: "#141418" },
  { id: "dark-brown", label: "Dark Brown", hex: "#3b2517" },
  { id: "chestnut", label: "Brown", hex: "#6a4226" },
  { id: "blonde", label: "Blonde", hex: "#c79a4b" },
  { id: "auburn", label: "Auburn", hex: "#8a3a1e" }
];

// Curated default fits per player so clicking around the squad immediately feels alive
const DEFAULT_PRESETS = [
  { jersey: "royal", shorts: "match", kicks: "wildcat-blue", socks: "white", headgear: "tieband", sleeve: "right", legGear: "one-leg", wristbands: true, accent: "cyan", ball: "spin", skin: "fair", hair: "fade", hairColor: "dark-brown" },
  { jersey: "royal", shorts: "match", kicks: "ice-frost", socks: "white", headgear: "none", sleeve: "right", legGear: "kneepads", wristbands: true, accent: "white", ball: "hip", skin: "light", hair: "flow", hairColor: "chestnut" },
  { jersey: "royal", shorts: "match", kicks: "stealth-ops", socks: "black", headgear: "headband", sleeve: "left", legGear: "tights", wristbands: false, accent: "royal", ball: "hip", skin: "light", hair: "spiky", hairColor: "dark-brown" },
  { jersey: "royal", shorts: "match", kicks: "gold-trophy", socks: "white", headgear: "none", sleeve: "none", legGear: "one-leg", wristbands: true, accent: "gold", ball: "spin", skin: "tan", hair: "curly", hairColor: "black" },
  { jersey: "royal", shorts: "match", kicks: "crimson-bolt", socks: "black", headgear: "goggles", sleeve: "both", legGear: "kneepads", wristbands: false, accent: "cyan", ball: "hip", skin: "fair", hair: "buzz", hairColor: "chestnut" },
  { jersey: "royal", shorts: "match", kicks: "wildcat-blue", socks: "royal", headgear: "headband", sleeve: "none", legGear: "tights", wristbands: true, accent: "white", ball: "hip", skin: "light", hair: "flow", hairColor: "blonde" },
  { jersey: "royal", shorts: "match", kicks: "volt-strike", socks: "black", headgear: "tieband", sleeve: "right", legGear: "one-leg", wristbands: true, accent: "gold", ball: "spin", skin: "fair", hair: "spiky", hairColor: "chestnut" },
  { jersey: "royal", shorts: "match", kicks: "ice-frost", socks: "white", headgear: "none", sleeve: "left", legGear: "none", wristbands: true, accent: "cyan", ball: "hip", skin: "light", hair: "curly", hairColor: "dark-brown" },
  { jersey: "royal", shorts: "match", kicks: "gold-trophy", socks: "black", headgear: "headband", sleeve: "right", legGear: "kneepads", wristbands: false, accent: "gold", ball: "hip", skin: "fair", hair: "fade", hairColor: "chestnut" },
  { jersey: "royal", shorts: "match", kicks: "wildcat-blue", socks: "white", headgear: "none", sleeve: "both", legGear: "tights", wristbands: true, accent: "white", ball: "spin", skin: "light", hair: "flow", hairColor: "blonde" },
  { jersey: "royal", shorts: "match", kicks: "gold-trophy", socks: "white", headgear: "tieband", sleeve: "right", legGear: "one-leg", wristbands: true, accent: "cyan", ball: "spin", skin: "fair", hair: "spiky", hairColor: "chestnut" }
];

export function getDefaultFit(playerIndex) {
  return { ...DEFAULT_PRESETS[playerIndex % DEFAULT_PRESETS.length] };
}

export function loadSavedFits() {
  try {
    const raw = localStorage.getItem(GEAR_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function getPlayerFit(playerId, playerIndex) {
  const saved = loadSavedFits();
  return { ...getDefaultFit(playerIndex), ...(saved[playerId] || {}) };
}

export function savePlayerFit(playerId, fit) {
  try {
    const saved = loadSavedFits();
    saved[playerId] = fit;
    localStorage.setItem(GEAR_STORAGE_KEY, JSON.stringify(saved));
  } catch {
    // ignore storage quota / private-mode errors
  }
}

export function clearPlayerFit(playerId) {
  try {
    const saved = loadSavedFits();
    delete saved[playerId];
    localStorage.setItem(GEAR_STORAGE_KEY, JSON.stringify(saved));
  } catch {
    // ignore
  }
}

export function randomFit(currentSkin, currentHair, currentHairColor) {
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)].id;
  return {
    jersey: pick(JERSEYS),
    shorts: Math.random() < 0.6 ? "match" : pick(SHORTS),
    kicks: pick(KICKS),
    socks: pick(SOCKS),
    headgear: pick(HEADGEAR),
    sleeve: pick(ARM_SLEEVES),
    legGear: pick(LEG_GEAR),
    wristbands: Math.random() < 0.65,
    accent: pick(ACCENT_COLORS),
    ball: pick(BALL_MODES),
    skin: currentSkin || pick(SKIN_TONES),
    hair: currentHair || pick(HAIR_STYLES),
    hairColor: currentHairColor || pick(HAIR_COLORS)
  };
}

export function resolveKitColors(fit) {
  const jersey = JERSEYS.find((j) => j.id === fit.jersey) || JERSEYS[0];
  const shortChoice = SHORTS.find((s) => s.id === fit.shorts) || SHORTS[0];
  const shorts = shortChoice.id === "match"
    ? { base: jersey.base, stripe: jersey.stripe, trim: jersey.trim }
    : { base: shortChoice.base, stripe: shortChoice.stripe, trim: shortChoice.trim };
  const kicks = KICKS.find((k) => k.id === fit.kicks) || KICKS[0];
  const socks = SOCKS.find((s) => s.id === fit.socks) || SOCKS[0];
  const accent = (ACCENT_COLORS.find((a) => a.id === fit.accent) || ACCENT_COLORS[2]).hex;
  const skin = (SKIN_TONES.find((s) => s.id === fit.skin) || SKIN_TONES[1]).hex;
  const hairColor = (HAIR_COLORS.find((h) => h.id === fit.hairColor) || HAIR_COLORS[1]).hex;
  return { jersey, shorts, kicks, socks, accent, skin, hairColor };
}
