"""Draws the desk the papers lie on wider and finer than it was photographed.

    python scripts/widen-desk.py

The lens leans back over that desk and comes near it: it sees past the photograph's left and upper edges, and at the end
closer than the photograph is sharp. Its own wood goes on there, put together from pieces of itself drawn by lot, and the
same grain once more, finer, lies on all of it. The far edges are let go: there the wood comes out of the desk the camera
leaves. Writes public/landing/plates/p8-desk-wide.webp; `.desk` of journey.module.css puts the photograph in it where it
was. Under the papers it is plain: they always cover it. Needs numpy and Pillow.
"""

import pathlib

import numpy as np
from PIL import Image, ImageFilter

ROOT = pathlib.Path(__file__).resolve().parent.parent
PLATES = ROOT / "public/landing/plates"
# What is added on each side, in shares of the photograph, and the picture's pixels to one of the photograph's.
LEFT, TOP, RIGHT, BELOW = 0.32, 0.32, 0.04, 0.04
FINER = 1.77

photo = Image.open(PLATES / "p8-desk-sheet.webp").convert("RGB")
W, H = photo.size
im = np.asarray(photo).astype(np.float32)
lot = np.random.default_rng(5)


def blur(a, radius):
    """A soft picture of `a`; as numbers, for Pillow's own blur takes bytes only."""
    reach = max(1, round(radius * 2.6))
    bell = np.exp(-(np.arange(-reach, reach + 1) ** 2) / (2 * radius**2)).astype(np.float32)
    bell /= bell.sum()
    for axis in (0, 1):
        pad = [(reach, reach) if each == axis else (0, 0) for each in range(a.ndim)]
        wide = np.pad(a, pad, "edge")
        length = wide.shape[axis] + 2 * reach
        shape = [-1 if each == axis else 1 for each in range(a.ndim)]
        spread = np.fft.rfft(wide, length, axis) * np.fft.rfft(bell, length).reshape(shape)
        whole = np.fft.irfft(spread, length, axis)
        a = np.take(whole, range(2 * reach, 2 * reach + a.shape[axis]), axis).astype(np.float32)
    return a


def take(a, x, y):
    x, y = np.clip(x, 0, a.shape[1] - 1.001), np.clip(y, 0, a.shape[0] - 1.001)
    x0, y0 = x.astype(int), y.astype(int)
    u, v = (x - x0)[..., None], (y - y0)[..., None]
    return (a[y0, x0] * (1 - u) + a[y0, x0 + 1] * u) * (1 - v) + (a[y0 + 1, x0] * (1 - u) + a[y0 + 1, x0 + 1] * u) * v


def soft(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


# ---- where there is nothing but wood: not under the sheet, the seal, the pen and what they throw on it
wood = np.ones((H, W), np.float32)
for x0, y0, x1, y1 in [(0.305, 0.045, 0.692, 0.962), (0.785, 0.09, 0.965, 0.43), (0.73, 0.31, 0.9, 0.85)]:
    wood[round(y0 * H) : round(y1 * H), round(x0 * W) : round(x1 * W)] = 0


def calm(radius):
    """The wood without what is finer than `radius`, going on under what lies on it."""
    weight = blur(wood, radius) + 1e-3
    return blur(im * wood[..., None], radius) / weight[..., None]


light = calm(46)
light = np.where((blur(wood, 46) > 0.02)[..., None], light, light[:, :60].mean((0, 1)))
coarse = np.clip(im / np.maximum(calm(15), 4), 0.4, 2.2)
fine = np.clip(im / np.maximum(calm(1.6), 4), 0.6, 1.6)


def pieces(source, shape, half, step):
    """A picture of that shape out of oval pieces of `source`, each from bare wood and fading into its neighbours. Dividing
    by the root of the squared weights keeps the grain as strong between two pieces as within one."""
    hy, hx = half
    whole = Image.fromarray((wood * 255).astype(np.uint8))
    bare = np.asarray(whole.filter(ImageFilter.MinFilter(3)))
    places = [(y, x) for y in range(hy, H - hy, 7) for x in range(hx, W - hx, 7) if bare[y - hy : y + hy, x - hx : x + hx].min() > 0]
    dy, dx = np.mgrid[-hy:hy, -hx:hx]
    weight = np.cos(np.clip(np.hypot(dx / hx, dy / hy), 0, 1) * np.pi / 2)[..., None] ** 2
    total = np.zeros((shape[0] + 2 * hy, shape[1] + 2 * hx, 3), np.float32)
    square = np.full((*total.shape[:2], 1), 1e-6, np.float32)
    for cy in range(hy, total.shape[0] - hy + 1, step[0]):
        for cx in range(hx, total.shape[1] - hx + 1, step[1]):
            y = int(np.clip(cy + lot.integers(-step[0] // 4, step[0] // 4 + 1), hy, total.shape[0] - hy))
            x = int(np.clip(cx + lot.integers(-step[1] // 4, step[1] // 4 + 1), hx, total.shape[1] - hx))
            sy, sx = places[lot.integers(len(places))]
            total[y - hy : y + hy, x - hx : x + hx] += weight * (source[sy - hy : sy + hy, sx - hx : sx + hx] - 1)
            square[y - hy : y + hy, x - hx : x + hx] += weight**2
    return 1 + (total / np.sqrt(square))[hy:-hy, hx:-hx]


# ---- the wide picture, in its own pixels; `x`, `y`: where on the photograph each lies
width, height = round(W * (1 + LEFT + RIGHT) * FINER), round(H * (1 + TOP + BELOW) * FINER)
ys, xs = np.mgrid[0:height, 0:width].astype(np.float32)
x, y = (xs + 0.5) / FINER - LEFT * W - 0.5, (ys + 0.5) / FINER - TOP * H - 0.5

out_of = np.hypot(np.maximum(-x, 0) + np.maximum(x - W, 0), np.maximum(-y, 0) + np.maximum(y - H, 0))
far = take(light, x, y)
# Past its edges the photograph's light is the same for a while and then goes down.
far = blur(far, 30) * (0.3 + 0.7 * np.exp(-((out_of / 420) ** 1.5)))[..., None]
rows, columns = int(height / FINER) + 2, int(width / FINER) + 2
grain = take(pieces(coarse, (rows, columns), (46, 118), (40, 104)), xs / FINER, ys / FINER)
beyond = far * grain

big = photo.resize((round(W * FINER), round(H * FINER)), Image.LANCZOS)
near = np.zeros_like(beyond)
oy, ox = round(TOP * H * FINER), round(LEFT * W * FINER)
near[oy : oy + big.height, ox : ox + big.width] = np.asarray(big, np.float32)
inside = soft(np.minimum(np.minimum(x, W - x), np.minimum(y, H - y)), 0, 80)[..., None]
out = beyond + (near - beyond) * inside

# The same grain finer, where there is wood, and strong where the lens rests: beside the page's left edge, under the words.
bare = take(blur(wood, 3)[..., None], x, y)
bare = np.where((out_of > 0)[..., None], 1, bare)
rests = soft(x / W, -0.24, -0.1) * (1 - soft(x / W, 0.34, 0.44)) * soft(y / H, -0.12, 0.0)
out *= 1 + (pieces(fine, (height, width), (40, 96), (34, 84)) - 1) * (0.7 + 1.7 * rests)[..., None] * bare

# The sheet itself never shows.
under = (x > 0.322 * W) & (x < 0.676 * W) & (y > 0.075 * H) & (y < 0.93 * H)
out[under] = im[round(0.5 * H), round(0.5 * W)]
seen = soft(x / W, -LEFT, -LEFT + 0.12) * soft(y / H, -TOP, -TOP + 0.18)
picture = Image.fromarray(np.clip(np.dstack([out, seen * 255]), 0, 255).astype(np.uint8), "RGBA")
picture.save(PLATES / "p8-desk-wide.webp", quality=58, alpha_quality=80, method=6)
print(picture.size, (PLATES / "p8-desk-wide.webp").stat().st_size)
