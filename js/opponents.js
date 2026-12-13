// ============================================================================
// OPPONENT IDENTITIES — authentic school colors + 100% original SVG mascots
// ============================================================================

const OPPONENTS = {
  Hawthorne: {
    school: "Hawthorne",
    mascot: "Hurricanes",
    primary: "#0e7490",
    dark: "#083344",
    accent: "#facc15",
    glow: "rgba(250, 204, 21, 0.45)",
    art: "hurricane"
  },
  Hamilton: {
    school: "Hamilton",
    mascot: "Patriots",
    primary: "#b91c1c",
    dark: "#450a0a",
    accent: "#f8fafc",
    glow: "rgba(239, 68, 68, 0.45)",
    art: "patriot"
  },
  "Sacred Heart": {
    school: "Sacred Heart",
    mascot: "Falcons",
    primary: "#dc2626",
    dark: "#450a0a",
    accent: "#fde047",
    glow: "rgba(220, 38, 38, 0.48)",
    art: "falcon"
  },
  NPES: {
    school: "NPES",
    mascot: "Sharks",
    primary: "#0f766e",
    dark: "#042f2e",
    accent: "#fbbf24",
    glow: "rgba(20, 184, 166, 0.48)",
    art: "shark"
  },
  RPMS: {
    school: "RPMS",
    mascot: "Eagles",
    primary: "#6d28d9",
    dark: "#2e1065",
    accent: "#facc15",
    glow: "rgba(139, 92, 246, 0.5)",
    art: "eagle"
  },
  Coonley: {
    school: "Coonley",
    mascot: "Cougars",
    primary: "#b45309",
    dark: "#451a03",
    accent: "#fde047",
    glow: "rgba(245, 158, 11, 0.48)",
    art: "cougar"
  },
  "Daystar Academy": {
    school: "Daystar Academy",
    mascot: "Falcons",
    primary: "#ca8a04",
    dark: "#3b2306",
    accent: "#fef08a",
    glow: "rgba(234, 179, 8, 0.48)",
    art: "falcon"
  },
  Burley: {
    school: "Burley",
    mascot: "Tigers",
    primary: "#881337",
    dark: "#3b0719",
    accent: "#f59e0b",
    glow: "rgba(245, 158, 11, 0.48)",
    art: "tiger"
  },
  Waters: {
    school: "Waters",
    mascot: "Wildcats",
    primary: "#047857",
    dark: "#022c22",
    accent: "#6ee7b7",
    glow: "rgba(16, 185, 129, 0.48)",
    art: "wildcat"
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
      art: "shield"
    }
  );
}

// 100% original bold vector sports emblems (zero copyrighted logos)
function renderMascotSVG(meta, extraClass = "") {
  const { primary: p, dark: d, accent: a, art } = meta;
  const uid = `m-${art}-${Math.random().toString(36).slice(2, 7)}`;

  const inner = {
    hurricane: `
      <g class="mascot-spin-slow">
        <path d="M100 18 C148 18 178 52 174 96 C170 132 146 154 114 162 C142 142 152 114 146 86 C138 56 112 42 84 48 C62 52 48 68 46 86 C36 52 60 18 100 18 Z" fill="${a}" stroke="#fff" stroke-width="3"/>
        <path d="M100 182 C52 182 22 148 26 104 C30 68 54 46 86 38 C58 58 48 86 54 114 C62 144 88 158 116 152 C138 148 152 132 154 114 C164 148 140 182 100 182 Z" fill="${p}" stroke="#fff" stroke-width="3"/>
      </g>
      <circle cx="100" cy="100" r="34" fill="${d}" stroke="#fff" stroke-width="3.5"/>
      <path d="M104 72 L84 102 L99 102 L93 128 L118 95 L102 95 Z" fill="${a}" stroke="#fff" stroke-width="2" stroke-linejoin="round"/>`,

    patriot: `
      <path d="M100 16 L172 44 L162 124 C156 158 130 176 100 188 C70 176 44 158 38 124 L28 44 Z" fill="${d}" stroke="#fff" stroke-width="4"/>
      <path d="M100 28 L160 52 L152 120 C147 148 126 164 100 174 C74 164 53 148 48 120 L40 52 Z" fill="${p}"/>
      <path d="M46 78 L154 78 L150 94 L50 94 Z" fill="#fff" opacity="0.9"/>
      <path d="M52 108 L148 108 L143 124 L57 124 Z" fill="#fff" opacity="0.9"/>
      <path d="M100 42 L111 72 L143 72 L117 90 L127 120 L100 102 L73 120 L83 90 L57 72 L89 72 Z" fill="${a}" stroke="${d}" stroke-width="3" stroke-linejoin="round"/>
      <path d="M72 144 L100 132 L128 144 L100 160 Z" fill="${a}"/>`,

    falcon: `
      <path d="M26 52 L82 28 L138 30 L176 58 L158 76 L176 94 L144 112 L162 136 L112 168 L56 164 L32 132 L48 108 L24 88 Z" fill="${d}" stroke="#fff" stroke-width="4" stroke-linejoin="round"/>
      <path d="M44 58 L88 38 L132 42 L154 60 L126 78 L150 96 L118 118 L66 130 L44 104 L60 84 Z" fill="${p}"/>
      <path d="M126 76 L178 96 L140 124 L118 106 Z" fill="${a}" stroke="#fff" stroke-width="3" stroke-linejoin="round"/>
      <path d="M124 98 L164 102 L142 120 Z" fill="${d}"/>
      <path d="M76 68 L118 76 L104 94 L72 86 Z" fill="#fff"/>
      <polygon points="94,76 112,80 102,90" fill="${d}"/>
      <path d="M62 128 L108 122 L124 148 L72 156 Z" fill="${a}" opacity="0.9"/>`,

    shark: `
      <path d="M104 16 C126 38 134 62 132 76 C158 84 176 106 182 130 C162 148 132 168 96 172 C58 176 30 156 18 126 C26 98 48 76 76 66 C80 42 90 26 104 16 Z" fill="${p}" stroke="#fff" stroke-width="4" stroke-linejoin="round"/>
      <path d="M36 128 C64 114 114 114 166 128 C148 156 120 168 92 168 C64 168 46 154 36 128 Z" fill="#f8fafc"/>
      <path d="M52 126 L64 144 L76 126 L88 146 L100 126 L112 146 L124 126 L136 144 L148 126" fill="none" stroke="${d}" stroke-width="4" stroke-linejoin="round"/>
      <path d="M68 86 L98 92 L82 104 Z" fill="${a}"/>
      <path d="M132 86 L104 92 L120 104 Z" fill="${a}"/>
      <path d="M36 92 L58 100 M32 104 L54 110" stroke="${d}" stroke-width="4" stroke-linecap="round"/>
      <path d="M164 92 L142 100 M168 104 L146 110" stroke="${d}" stroke-width="4" stroke-linecap="round"/>`,

    eagle: `
      <path d="M16 56 L66 76 L86 32 L100 22 L114 32 L134 76 L184 56 L166 118 L136 134 L100 176 L64 134 L34 118 Z" fill="${d}" stroke="#fff" stroke-width="4" stroke-linejoin="round"/>
      <path d="M30 68 L74 84 L100 36 L126 84 L170 68 L154 112 L100 158 L46 112 Z" fill="${p}"/>
      <path d="M72 68 L100 50 L128 68 L118 104 L100 116 L82 104 Z" fill="#ffffff"/>
      <path d="M88 94 L100 84 L112 94 L106 128 L100 138 L94 128 Z" fill="${a}" stroke="${d}" stroke-width="2.5" stroke-linejoin="round"/>
      <polygon points="78,76 96,84 82,90" fill="${d}"/>
      <polygon points="122,76 104,84 118,90" fill="${d}"/>
      <circle cx="86" cy="83" r="3.5" fill="${a}"/>
      <circle cx="114" cy="83" r="3.5" fill="${a}"/>`,

    cougar: `
      <path d="M36 42 L68 54 L100 44 L132 54 L164 42 L156 84 L176 112 L146 150 L100 178 L54 150 L24 112 L44 84 Z" fill="${p}" stroke="#fff" stroke-width="4" stroke-linejoin="round"/>
      <path d="M46 54 L66 64 L54 80 Z M154 54 L134 64 L146 80 Z" fill="${d}"/>
      <path d="M56 116 L100 100 L144 116 L132 152 L100 166 L68 152 Z" fill="${a}"/>
      <path d="M62 84 L92 94 L72 102 Z" fill="#fff"/>
      <path d="M138 84 L108 94 L128 102 Z" fill="#fff"/>
      <polygon points="76,89 88,94 78,99" fill="${d}"/>
      <polygon points="124,89 112,94 122,99" fill="${d}"/>
      <polygon points="88,112 112,112 100,126" fill="${d}"/>
      <path d="M74 134 L84 150 L92 136 L108 136 L116 150 L126 134" fill="#fff" stroke="${d}" stroke-width="3" stroke-linejoin="round"/>`,

    tiger: `
      <path d="M34 40 L68 52 L100 40 L132 52 L166 40 L158 84 L178 114 L148 152 L100 180 L52 152 L22 114 L42 84 Z" fill="${a}" stroke="#fff" stroke-width="4" stroke-linejoin="round"/>
      <path d="M100 42 L92 74 L108 74 Z" fill="${d}"/>
      <path d="M42 74 L74 80 L50 92 Z M158 74 L126 80 L150 92 Z" fill="${p}"/>
      <path d="M30 106 L64 108 L40 124 Z M170 106 L136 108 L160 124 Z" fill="${p}"/>
      <path d="M60 116 L100 104 L140 116 L130 156 L100 170 L70 156 Z" fill="#fff"/>
      <path d="M64 86 L92 94 L72 102 Z M136 86 L108 94 L128 102 Z" fill="${d}"/>
      <circle cx="80" cy="94" r="4" fill="${a}"/>
      <circle cx="120" cy="94" r="4" fill="${a}"/>
      <polygon points="88,112 112,112 100,126" fill="${p}"/>
      <path d="M76 132 L124 132 L116 154 L84 154 Z" fill="${d}"/>
      <polygon points="82,132 88,146 94,132" fill="#fff"/>
      <polygon points="106,132 112,146 118,132" fill="#fff"/>`,

    wildcat: `
      <path d="M32 34 L72 52 L100 42 L128 52 L168 34 L160 82 L180 112 L152 146 L100 182 L48 146 L20 112 L40 82 Z" fill="${p}" stroke="#fff" stroke-width="4" stroke-linejoin="round"/>
      <path d="M44 48 L66 60 L54 78 Z M156 48 L134 60 L146 78 Z" fill="${d}"/>
      <path d="M62 72 L94 88 L72 98 Z M138 72 L106 88 L128 98 Z" fill="${a}"/>
      <polygon points="78,82 90,88 78,94" fill="${d}"/>
      <polygon points="122,82 110,88 122,94" fill="${d}"/>
      <path d="M58 118 L100 102 L142 118 L132 152 L100 170 L68 152 Z" fill="${d}"/>
      <polygon points="88,108 112,108 100,122" fill="${a}"/>
      <polygon points="76,126 84,148 92,128" fill="#fff"/>
      <polygon points="108,128 116,148 124,126" fill="#fff"/>
      <path d="M28 104 L52 112 M172 104 L148 112 M34 122 L56 126 M166 122 L144 126" stroke="${a}" stroke-width="4" stroke-linecap="round"/>`
  }[art] || `
      <path d="M100 18 L170 48 L158 136 L100 182 L42 136 L30 48 Z" fill="${p}" stroke="#fff" stroke-width="4"/>
      <circle cx="100" cy="100" r="34" fill="${a}"/>`;

  return `
    <svg class="mascot-svg ${extraClass}" viewBox="0 0 200 200" role="img" aria-label="${meta.school} ${meta.mascot} mascot">
      <defs>
        <radialGradient id="${uid}" cx="50%" cy="45%" r="55%">
          <stop offset="0%" stop-color="${a}" stop-opacity="0.35"/>
          <stop offset="100%" stop-color="${p}" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <circle cx="100" cy="100" r="94" fill="url(#${uid})"/>
      ${inner}
    </svg>`;
}
