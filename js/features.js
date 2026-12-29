// ============================================================================
// ALCOTT WILDCATS — FEATURE FLAGS (Light Switches for Prod vs. Local Dev)
//
// - On localhost: ALL pages + sample dev data stay ON so design work continues.
// - On live site (GitHub Pages): only approved pages stay ON; WIP pages are
//   hidden from navigation & redirect safely back to Home.
// - Tip: append ?mode=prod on localhost to preview the exact live parent view,
//   or ?preview=1 on the live site to sneak-peek work-in-progress pages.
// ============================================================================

(function () {
  const params = new URLSearchParams(location.search);
  const isLocalHost =
    location.hostname === "localhost" ||
    location.hostname === "127.0.0.1" ||
    location.hostname === "alcott-wildcats-bb6.web.app" ||
    location.hostname === "alcott-wildcats-bb6.firebaseapp.com" ||
    location.hostname.endsWith(".local") ||
    /^192\.168\./.test(location.hostname) ||
    /^192\.0\.0\./.test(location.hostname) ||
    /^10\./.test(location.hostname) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(location.hostname) ||
    location.protocol === "file:";

  const forceProd = params.get("mode") === "prod";
  const forcePreview = params.get("preview") === "1";
  const forceSample = params.get("sample") === "1";
  const isDevMode = (isLocalHost && !forceProd) || forcePreview;

  // Flip any of these to `true` when ready to launch on the live parent site!
  const FEATURES = {
    home: true,
    schedule: true,
    standings: true,
    gameday: true,
    roster: isDevMode,
    stats: true,
    playbook: true,
    statSheet: isDevMode,
    sampleData: forceSample // clean 0-0 pre-season state by default (?sample=1 to preview mock stats)
  };

  window.FEATURES = FEATURES;
  window.IS_PROD_VIEW = !isDevMode;

  // Map filenames to their feature flag
  const PAGE_FEATURE = {
    "roster.html": "roster",
    "stats.html": "stats",
    "playbook.html": "playbook",
    "game.html": "gameday",
    "stat-sheet.html": "statSheet"
  };

  // Redirect away from turned-OFF pages in Prod (skip /coach/ hidden hub)
  if (!location.pathname.includes("/coach/")) {
    const file = location.pathname.split("/").pop() || "index.html";
    const flag = PAGE_FEATURE[file];
    if (flag && !FEATURES[flag]) {
      location.replace("index.html");
      return;
    }
  }

  // Mark body with view mode & hide any nav/dock elements whose feature is OFF
  document.addEventListener("DOMContentLoaded", () => {
    document.body.dataset.viewMode = isDevMode ? "dev" : "prod";

    document.querySelectorAll("[data-feature]").forEach((el) => {
      const flag = el.dataset.feature;
      if (flag in FEATURES && !FEATURES[flag]) {
        el.remove();
      }
    });

    // Show elements intended specifically for Prod (e.g., Weekly Practice dock card)
    document.querySelectorAll("[data-prod-only]").forEach((el) => {
      if (isDevMode) el.remove();
      else el.classList.remove("is-hidden");
    });

    // Preserve ?mode=prod or ?preview=1 across internal links
    if (forceProd || forcePreview) {
      document.querySelectorAll("a[href]").forEach((a) => {
        const href = a.getAttribute("href");
        if (!href || href.startsWith("http") || href.startsWith("#") || href.startsWith("mailto:")) return;
        const url = new URL(href, location.href);
        if (forceProd) url.searchParams.set("mode", "prod");
        if (forcePreview) url.searchParams.set("preview", "1");
        a.setAttribute("href", url.pathname + url.search + url.hash);
      });
    }
  });
})();
