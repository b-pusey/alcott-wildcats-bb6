#!/usr/bin/env python3
"""Remove a flat chroma-green background from an image and save a trimmed transparent PNG.

    python3 tools/chroma_key.py input.jpg assets/player-avatar.png
"""
import sys
import numpy as np
from PIL import Image, ImageFilter

src, dst = sys.argv[1], sys.argv[2]
img = Image.open(src).convert("RGB")
a = np.asarray(img).astype(np.float32)
r, g, b = a[..., 0], a[..., 1], a[..., 2]

# "Greenness": how much green dominates the other channels.
greenness = g - np.maximum(r, b)
alpha = np.clip(1.0 - (greenness - 40.0) / 80.0, 0.0, 1.0)  # soft edge between 40..120

# Despill: pull residual green out of semi-transparent edge pixels.
spill = np.clip(g - np.maximum(r, b), 0, None)
g_fixed = g - spill * (1.0 - alpha * 0.25)
out = np.dstack([r, np.minimum(g, g_fixed), b, alpha * 255.0]).clip(0, 255).astype(np.uint8)

im = Image.fromarray(out, "RGBA")
# Slight alpha erosion to kill green fringe.
a_ch = im.getchannel("A").filter(ImageFilter.MinFilter(3))
im.putalpha(a_ch)
im = im.crop(im.getbbox())
im.save(dst, optimize=True)
print("saved", dst, im.size)
