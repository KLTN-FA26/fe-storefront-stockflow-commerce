"""The design desk with its monitor asleep: `p1-desk-asleep.webp`, from `p1-design-desk.webp`.

Lit and empty, the screen was the brightest thing in the picture, behind the flat sheet. Only its light is taken: the lamp
before it, the wall and the desk stay as they were photographed.
"""

import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

photo = Image.open("public/landing/plates/p1-design-desk.webp").convert("RGB")
W, H = photo.size
# The screen, less the lamp that stands before its corner, as measured on the picture at half its size.
SCREEN = [(868, 58), (1186, 24), (1164, 66), (1163, 80), (1176, 92), (1256, 118), (1262, 124), (1249, 328), (858, 318)]
mask = Image.new("L", (W, H))
ImageDraw.Draw(mask).polygon([(x * W / 1440, y * H / 810) for x, y in SCREEN], fill=255)
mask = np.asarray(mask.filter(ImageFilter.GaussianBlur(W / 480))).astype(np.float32)[..., None] / 255

im = (np.asarray(photo).astype(np.float32) / 255) ** 2.2
ys, xs = np.mgrid[0:H, 0:W].astype(np.float32)
# Dark glass still shows a little of the room: more towards the lamp's light on the desk.
sheen = np.exp(-(((xs / W - 0.79) / 0.13) ** 2 + ((ys / H - 0.36) / 0.2) ** 2))[..., None]
asleep = im * (0.07 + 0.07 * sheen)
out = im + (asleep - im) * mask
# A little noise keeps the dark from falling into bands.
noise = np.random.default_rng(1).normal(0, 0.6 / 255, (H, W, 1)).astype(np.float32) * mask
out = np.clip(np.clip(out, 0, 1) ** (1 / 2.2) + noise, 0, 1)
picture = Image.fromarray((out * 255 + 0.5).astype(np.uint8))
if len(sys.argv) > 1:
    picture.save(sys.argv[1])
else:
    picture.save("public/landing/plates/p1-desk-asleep.webp", quality=84, method=6)
