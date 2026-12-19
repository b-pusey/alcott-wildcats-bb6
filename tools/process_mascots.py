#!/usr/bin/env python3
"""Cut out Nano Banana mascot stickers using exterior flood-fill + despill,
and optimize the arena hero background to WebP.
"""
import os
from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

BRAIN = Path(os.environ.get("AGY_BRAIN_DIR", str(Path.home() / ".gemini" / "antigravity" / "brain")))
ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "assets" / "mascots"
OUT_DIR.mkdir(parents=True, exist_ok=True)

MASCOTS = [
    ("hawthorne-hurricanes", "hurricane_mascot_emblem_1797142151888.jpg", "green"),
    ("hamilton-patriots", "patriot_mascot_logo_1797142150678.jpg", "green"),
    ("sacred-heart-falcons", "falcon_mascot_logo_1797142149985.jpg", "green"),
    ("npes-sharks", "great_white_shark_mascot_logo_1797142153067.jpg", "green"),
    ("rpms-eagles", "alcott_eagle_mascot_logo_1797142165047.jpg", "green"),
    ("coonley-cougars", "cougar_mascot_emblem_1797142171354.jpg", "green"),
    ("daystar-falcons", "falcon_mascot_logo_1797142165395.jpg", "green"),
    ("burley-tigers", "bengal_tiger_mascot_emblem_1797142165900.jpg", "green"),
    ("waters-wildcats", "emerald_wildcat_mascot_logo_1797142166736.jpg", "magenta"),
]


def is_bg_mask(arr, mode):
    r, g, b = arr[..., 0], arr[..., 1], arr[..., 2]
    if mode == "green":
        return (g - np.maximum(r, b)) > 55
    # magenta (#FF00FF): high R and B, low G
    return (np.minimum(r, b) - g) > 55


def cutout_sticker(src_path, dst_path, mode):
    img = Image.open(src_path).convert("RGB")
    arr = np.asarray(img, dtype=np.float32)
    h, w, _ = arr.shape
    bg_candidate = is_bg_mask(arr, mode)

    # Flood-fill from outer border so interior colors are never touched
    visited = np.zeros((h, w), dtype=bool)
    q = deque()
    for x in range(w):
        if bg_candidate[0, x]:
            visited[0, x] = True
            q.append((0, x))
        if bg_candidate[h - 1, x]:
            visited[h - 1, x] = True
            q.append((h - 1, x))
    for y in range(h):
        if bg_candidate[y, 0] and not visited[y, 0]:
            visited[y, 0] = True
            q.append((y, 0))
        if bg_candidate[y, w - 1] and not visited[y, w - 1]:
            visited[y, w - 1] = True
            q.append((y, w - 1))

    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and bg_candidate[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))

    # Also remove any enclosed pure chroma-key holes (e.g., gap between arm and torso)
    r0, g0, b0 = arr[..., 0], arr[..., 1], arr[..., 2]
    if mode == "green":
        pure_hole = (g0 > 180) & ((g0 - np.maximum(r0, b0)) > 110)
    else:
        pure_hole = (r0 > 180) & (b0 > 180) & ((np.minimum(r0, b0) - g0) > 110)
    visited = visited | pure_hole

    alpha = np.where(visited, 0.0, 255.0).astype(np.uint8)
    alpha_im = Image.fromarray(alpha, "L")
    # Erode 1px to kill any residual green/magenta fringe on the white sticker border
    alpha_im = alpha_im.filter(ImageFilter.MinFilter(3))
    a_np = np.asarray(alpha_im, dtype=np.float32) / 255.0

    # Mild edge despill on boundary pixels
    r, g, b = arr[..., 0], arr[..., 1], arr[..., 2]
    if mode == "green":
        spill = np.clip(g - np.maximum(r, b), 0, None)
        g = np.where(a_np < 1.0, g - spill, g)
    else:
        spill = np.clip(np.minimum(r, b) - g, 0, None)
        r = np.where(a_np < 1.0, r - spill, r)
        b = np.where(a_np < 1.0, b - spill, b)

    rgba = np.dstack([r, g, b, a_np * 255.0]).clip(0, 255).astype(np.uint8)
    out = Image.fromarray(rgba, "RGBA")
    bbox = out.getbbox()
    if bbox:
        out = out.crop(bbox)
    out.thumbnail((420, 420), Image.Resampling.LANCZOS)
    out.save(dst_path, format="WEBP", quality=90, method=6)
    print(f"OK {dst_path.name}: {out.size}, {dst_path.stat().st_size // 1024}KB")


def main():
    for slug, fname, mode in MASCOTS:
        cutout_sticker(BRAIN / fname, OUT_DIR / f"{slug}.webp", mode)

    # Optimize arena spotlight background
    arena_src = BRAIN / "arena_hero_background_1797142151113.jpg"
    arena_dst = ROOT / "assets" / "arena-bg.webp"
    arena = Image.open(arena_src).convert("RGB")
    arena.thumbnail((1600, 900), Image.Resampling.LANCZOS)
    arena.save(arena_dst, format="WEBP", quality=82, method=6)
    print(f"OK {arena_dst.name}: {arena.size}, {arena_dst.stat().st_size // 1024}KB")


if __name__ == "__main__":
    main()
