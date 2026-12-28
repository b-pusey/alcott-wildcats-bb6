// ============================================================================
// OPPONENT IDENTITIES — authentic school colors + custom Nano Banana mascots
// ============================================================================

const OPPONENTS = {
  Hawthorne: {
    school: "Hawthorne",
    mascot: "Hurricanes",
    primary: "#0e7490",
    dark: "#083344",
    accent: "#facc15",
    glow: "rgba(250, 204, 21, 0.5)",
    img: "assets/mascots/hawthorne-hurricanes.webp"
  },
  Hamilton: {
    school: "Hamilton",
    mascot: "Patriots",
    primary: "#b91c1c",
    dark: "#450a0a",
    accent: "#f8fafc",
    glow: "rgba(239, 68, 68, 0.5)",
    img: "assets/mascots/hamilton-patriots.webp"
  },
  "Sacred Heart": {
    school: "Sacred Heart",
    mascot: "Falcons",
    primary: "#dc2626",
    dark: "#450a0a",
    accent: "#fde047",
    glow: "rgba(220, 38, 38, 0.52)",
    img: "assets/mascots/sacred-heart-falcons.webp"
  },
  NPES: {
    school: "NPES",
    mascot: "Sharks",
    primary: "#0f766e",
    dark: "#042f2e",
    accent: "#fbbf24",
    glow: "rgba(20, 184, 166, 0.52)",
    img: "assets/mascots/npes-sharks.webp"
  },
  RPMS: {
    school: "RPMS",
    mascot: "Eagles",
    primary: "#6d28d9",
    dark: "#2e1065",
    accent: "#facc15",
    glow: "rgba(139, 92, 246, 0.55)",
    img: "assets/mascots/rpms-eagles.webp"
  },
  Coonley: {
    school: "Coonley",
    mascot: "Cougars",
    primary: "#b45309",
    dark: "#451a03",
    accent: "#fde047",
    glow: "rgba(245, 158, 11, 0.52)",
    img: "assets/mascots/coonley-cougars.webp"
  },
  "Daystar Academy": {
    school: "Daystar Academy",
    mascot: "Falcons",
    primary: "#ca8a04",
    dark: "#1e293b",
    accent: "#fef08a",
    glow: "rgba(234, 179, 8, 0.52)",
    img: "assets/mascots/daystar-falcons.webp"
  },
  Burley: {
    school: "Burley",
    mascot: "Tigers",
    primary: "#881337",
    dark: "#3b0719",
    accent: "#f59e0b",
    glow: "rgba(245, 158, 11, 0.52)",
    img: "assets/mascots/burley-tigers.webp"
  },
  "Oscar Mayer": {
    school: "Oscar Mayer",
    mascot: "Bulldogs",
    primary: "#991b1b",
    dark: "#290c10",
    accent: "#facc15",
    glow: "rgba(239, 68, 68, 0.52)",
    img: "assets/mascots/oscar-mayer-bulldogs.webp"
  },
  Waters: {
    school: "Waters",
    mascot: "Wildcats",
    primary: "#047857",
    dark: "#022c22",
    accent: "#6ee7b7",
    glow: "rgba(16, 185, 129, 0.52)",
    img: "assets/mascots/waters-wildcats.webp"
  },
  "Opponent TBD": {
    school: "Opponent TBD",
    mascot: "Official NBL Scrimmage (TBC)",
    primary: "#334155",
    dark: "#0f172a",
    accent: "#facc15",
    glow: "rgba(250, 204, 21, 0.45)",
    img: "assets/wildcat-mascot.png"
  }
};

function getOpponentMeta(name) {
  return (
    OPPONENTS[name] || {
      school: name,
      mascot: "Rivals",
      primary: "#475569",
      dark: "#0f172a",
      accent: "#e2e8f0",
      glow: "rgba(148, 163, 184, 0.4)",
      img: "assets/wildcat-mascot.png"
    }
  );
}

function renderMascotSVG(meta, extraClass = "") {
  const root = typeof SITE_ROOT === "string" ? SITE_ROOT : "";
  return `<img src="${root}${meta.img}" alt="${escapeHTML(meta.school)} ${escapeHTML(meta.mascot)} mascot" class="mascot-sticker ${extraClass}" loading="lazy">`;
}
