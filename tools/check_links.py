#!/usr/bin/env python3
"""
Static link & asset checker for the Alcott Wildcats site.

Scans every HTML page (root + coach/), every JS file, and every CSS file for
local references (href/src, JS string paths, CSS url()) and verifies each
target file exists. Exits non-zero if anything is broken.

Usage:  python3 tools/check_links.py
"""

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SKIP_DIRS = {".git", ".firebase", "node_modules", ".agents", "tools", "docs"}
# Dev-only pages that are intentionally absent on main (e.g., Roster)
ALLOW_MISSING = {"roster.html"}
EXTS = r"(?:html|json|png|webp|jpg|jpeg|svg|gif|css|js|ico|ics)"

ATTR_RE = re.compile(r"""(?:href|src)\s*=\s*["']([^"'#][^"']*)["']""", re.I)
JS_STR_RE = re.compile(r"""["'`]((?:\.\./)?(?:[\w\-]+/)*[\w\-\.]+\.""" + EXTS + r""")(?:[?#][^"'`]*)?["'`]""")
CSS_URL_RE = re.compile(r"""url\(\s*["']?([^"')]+)["']?\s*\)""")


def is_external(ref: str) -> bool:
    return bool(re.match(r"^(?:[a-z]+:|//|#|\$\{)", ref, re.I)) or "${" in ref


def clean(ref: str) -> str:
    return ref.split("#", 1)[0].split("?", 1)[0].strip()


def iter_files(pattern: str):
    for p in ROOT.rglob(pattern):
        if any(part in SKIP_DIRS for part in p.relative_to(ROOT).parts):
            continue
        yield p


def check(ref: str, base_dir: Path, source: Path, broken: list, also_root: bool = False):
    if not ref or is_external(ref):
        return
    target = clean(ref)
    if not target or Path(target).name in ALLOW_MISSING:
        return
    candidates = [(base_dir / target).resolve()]
    if also_root:
        # JS may run on root pages or on the hidden coach/ pages
        candidates.append((ROOT / target).resolve())
        candidates.append((ROOT / "coach" / target).resolve())
    if not any(c.exists() for c in candidates):
        broken.append((source.relative_to(ROOT).as_posix(), ref))


def main() -> int:
    broken = []
    pages = sorted(iter_files("*.html"))
    for page in pages:
        text = page.read_text(encoding="utf-8", errors="ignore")
        for ref in ATTR_RE.findall(text):
            check(ref, page.parent, page, broken)

    for js in sorted(iter_files("*.js")):
        text = js.read_text(encoding="utf-8", errors="ignore")
        for ref in JS_STR_RE.findall(text):
            if ref.startswith(("-", ".png", ".")) and not ref.startswith("../"):
                continue  # string fragments like ".png" -> "-wm.png" replacements
            # JS paths resolve relative to the page (site root), not the script
            check(ref, ROOT, js, broken, also_root=True)

    for css in sorted(iter_files("*.css")):
        text = css.read_text(encoding="utf-8", errors="ignore")
        for ref in CSS_URL_RE.findall(text):
            if ref.startswith("data:"):
                continue
            check(ref, css.parent, css, broken)

    print(f"Scanned {len(pages)} pages, JS, and CSS files.")
    if broken:
        print(f"BROKEN LINKS ({len(broken)}):")
        for src, ref in broken:
            print(f"  {src}: {ref}")
        return 1
    print("LINK CHECK PASSED — 0 broken local links or assets.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
