"""Draws what lies under the picture of the design desk: its table top going on towards the lens, out of focus, until it
has the tone of the desk the papers lie on. The camera looks down along it from the one stage to the other.
Writes public/landing/plates/p1-below.webp, as wide as the picture and as high.
"""

import numpy as np
from PIL import Image, ImageFilter

WIDTH, HEIGHT = 960, 540
desk = Image.open("public/landing/plates/p1-design-desk.webp").convert("RGB").resize((WIDTH, HEIGHT))
wood = Image.open("public/landing/plates/p8-desk-sheet.webp").convert("RGB").resize((WIDTH, HEIGHT))
near = np.asarray(desk).astype(np.float32)[-10:].mean(0)
near = np.stack([np.convolve(np.pad(near[:, c], 40, "edge"), np.ones(81) / 81, "valid") for c in range(3)], 1)
far = np.asarray(wood).astype(np.float32)
# Without the sheet, the pen and the stamp: from the left of them straight over to the right.
left, right = far[:, 250:285].mean(1), far[:, 905:955].mean(1)
span = np.clip((np.arange(WIDTH) - 270) / 660, 0, 1)[None, :, None]
far = np.where(np.arange(WIDTH)[None, :, None] < 270, far, left[:, None] * (1 - span) + right[:, None] * span)
far = np.asarray(
    Image.fromarray(far.astype(np.uint8)).filter(ImageFilter.GaussianBlur(36))
).astype(np.float32)
down = np.clip(np.linspace(0, 1, HEIGHT) / 0.7, 0, 1)[:, None, None]
down = down * down * (3 - 2 * down)
out = near[None] * (1 - down) + far * down
out += np.random.default_rng(1).normal(0, 1.1, (HEIGHT, WIDTH, 1))
Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).save(
    "public/landing/plates/p1-below.webp", quality=88, method=6
)
