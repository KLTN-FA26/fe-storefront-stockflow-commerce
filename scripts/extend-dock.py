"""Extends the photograph of the dock to the right and down, for the lens that flies over its yard (`journey/film.ts`).

On its way down to the ground the lens looks at concrete that lies nearer than the photograph begins, and past its right
end. There the yard goes on: its light runs out into the dark, its grain is that of the photograph's own concrete a little
further off, laid on the ground in the same perspective; right of the gate the wall goes on as it is left of its drain pipe.
Writes public/landing/plates/p5-dock-wide.webp, RIGHT more to the right and BELOW more below, in shares of the picture
(`DOCK_BEYOND` in `journey/layout.ts`); the rest is the photograph itself.
"""

import sys

import numpy as np
from PIL import Image

RIGHT, BELOW = 0.24, 0.2
photo = Image.open("public/landing/plates/p5-dock-dusk.webp").convert("RGB")
W, H = photo.size
im = np.asarray(photo).astype(np.float32)
WIDE, HIGH = round(W * (1 + RIGHT)), round(H * (1 + BELOW))

# The lens it was taken with (`film.ts`): its height over the ground, how far it looks up, and what it takes in.
EYE, COS, SIN, ACROSS, DOWN = 1.45, 0.99983, -0.01834, 1.0871, 0.6115
# Where the ground meets the wall, down the picture.
FOOT = 0.6735


def ground(u, v):
    """The place on the ground a point of the picture shows, in metres: to the right, and away from the lens."""
    up = -(v - 0.5) * DOWN
    t = -EYE / np.minimum(-SIN + COS * up, -1e-3)
    return (u - 0.5) * ACROSS * t, (COS + SIN * up) * t


def picture(x, z):
    """The other way round."""
    deep = EYE * SIN + z * COS
    up = -EYE * COS + z * SIN
    return 0.5 + x / deep / ACROSS, 0.5 - up / deep / DOWN


def take(a, x, y):
    x, y = np.clip(x, 0, a.shape[1] - 1.001), np.clip(y, 0, a.shape[0] - 1.001)
    x0, y0 = x.astype(int), y.astype(int)
    u, v = (x - x0)[..., None], (y - y0)[..., None]
    return (a[y0, x0] * (1 - u) + a[y0, x0 + 1] * u) * (1 - v) + (a[y0 + 1, x0] * (1 - u) + a[y0 + 1, x0 + 1] * u) * v


def box(a, r, axis):
    pad = [(0, 0)] * a.ndim
    pad[axis] = (r + 1, r)
    s = np.cumsum(np.pad(a, pad, mode="edge"), axis=axis, dtype=np.float64)
    n = a.shape[axis]
    return ((np.take(s, np.arange(2 * r + 1, n + 2 * r + 1), axis) - np.take(s, np.arange(n), axis)) / (2 * r + 1)).astype(np.float32)


def blur(a, down, across):
    for _ in range(3):
        a = box(box(a, down, 0), across, 1) if across else box(a, down, 0)
    return a


def soft(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return (t * t * (3 - 2 * t))[..., None]


ys, xs = np.mgrid[0:H, 0:W].astype(np.float32)
u, v = (xs + 0.5) / W, (ys + 0.5) / H
x, z = ground(u, np.maximum(v, FOOT + 0.004))

# The photograph's concrete with the light taken out of it, everywhere as lively as where no lamp glints in it.
calm = blur(im, 14, 46)
grain = im / np.maximum(calm, 6) - 1
lively = np.sqrt(blur((grain**2).mean(2, keepdims=True), 20, 90))
grain *= np.clip(0.085 / np.maximum(lively, 0.02), 0, 1.6)


# Its joints stay where they are: over each lies the concrete beside it. By two points in the picture.
def joint(one, other, half):
    (x0, z0), (x1, z1) = (ground(np.float32(a), np.float32(b)) for a, b in (one, other))
    across = np.hypot(x1 - x0, z1 - z0)
    return 1 - soft(np.abs((x - x0) * (z1 - z0) - (z - z0) * (x1 - x0)) / across, half, half * 2.2)


RIGHT_JOINT = ((0.653, 0.7346), (0.9965, 0.9735))
JOINTS = (
    (((0.267, 0.673), (0.004, 0.945)), 0.05, 70, 0),
    (RIGHT_JOINT, 0.05, -70, 0),
    (((0.2, 0.9136), (0.8, 0.9136)), 0.09, 0, 34),
    (((0.2, 0.766), (0.8, 0.766)), 0.14, 0, 20),
)
for points, half, aside, down in JOINTS:
    beside = np.roll(np.roll(grain, aside, axis=1), down, axis=0)
    grain += (beside - grain) * joint(*points, half)

ys, xs = np.mgrid[0:HIGH, 0:WIDE].astype(np.float32)
u, v = (xs + 0.5) / W, (ys + 0.5) / H
out = im[np.minimum(ys, H - 1).astype(int), np.minimum(xs, W - 1).astype(int)].copy()

# ---- the ground: its light goes on from the photograph's end and runs out, and with it the lamps' streaks
far_right, far_down = np.maximum(u - 1, 0), np.maximum(v - 1, 0)
dark = np.array([37.0, 32.0, 28.0], np.float32)
shine = take(blur(im, 22, 70), np.minimum(xs, W - 26), np.minimum(ys, H - 20))
stays = np.exp(-far_right / 0.2 - far_down / 0.07)[..., None]
light = dark + (shine - dark) * stays
x, z = ground(u, np.maximum(v, FOOT + 0.004))
# Right of the photograph the grain comes from the same distance, a good way to the left. Under it, from a metre and a half
# further off.
from_left = take(grain, (u - 0.7) * W - 0.5, np.minimum(ys, H - 2))
uu, vv = picture(x - 0.55, z + 1.55)
from_far = take(grain, uu * W - 0.5, vv * H - 0.5)
under = soft(v, 0.96, 1.0)
made = light * (1 + from_left + (from_far - from_left) * under)
# The joints that leave the photograph at the right go on: one towards the lens, two along the wall.
made *= 1 - 0.45 * joint(*RIGHT_JOINT, 0.006) * np.exp(-far_down / 0.3)[..., None]
for (points, _, _, _), half in zip(JOINTS[2:], (0.007, 0.011), strict=True):
    made *= 1 - 0.34 * joint(*points, half) * (1 - under)
joins = np.maximum(soft(v, 0.95, 0.998), soft(u, 0.962, 0.998))
yard = soft(v, FOOT + 0.002, FOOT + 0.006)
out += (made - out) * joins * yard

# ---- the wall right of the gate: a piece from between the lamps, its ribs in step with those at the photograph's end
piece = im[:, round(0.27 * W) : round(0.56 * W)]
rows = slice(round(0.32 * H), round(0.57 * H))
last = im[rows, W - 36 :].mean((0, 2))
flat = piece[rows].mean((0, 2))
errors = [
    np.abs((last - last.mean()) - (flat[o : o + 36] - flat[o : o + 36].mean())).mean() for o in range(100)
]
start = int(np.argmin(errors)) + 36
wall = piece[:, start : start + WIDE - W]
tone = blur(im[:, W - 36 :].mean(1, keepdims=True), 6, 0) / np.maximum(
    blur(piece.mean(1, keepdims=True), 6, 0), 3
)
wall = wall * np.clip(tone, 0.4, 2.5)
stands = (soft(v, 0.28, 0.2815) * (1 - yard))[:H, W:]
out[:H, W:] += (wall - out[:H, W:]) * stands

target = sys.argv[1] if len(sys.argv) > 1 else "public/landing/plates/p5-dock-wide.webp"
picture_out = Image.fromarray(np.clip(out + 0.5, 0, 255).astype(np.uint8))
picture_out.save(target, quality=int(sys.argv[2]) if len(sys.argv) > 2 else 84, method=6)
print(target, picture_out.size)
