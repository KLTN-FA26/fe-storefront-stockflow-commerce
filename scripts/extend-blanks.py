"""Extends the photograph of the blanks to the left and down, where the window is wider or taller than it is.

What the photograph shows at its edge goes on: the metal table to its corner, its front edge, the dark hall behind and
under it. Writes public/landing/real/s3-round.webp, LEFT more to the left and BELOW more below, in shares of the
picture; the middle is the photograph itself.
"""

import numpy as np
from PIL import Image, ImageFilter

LEFT, BELOW = 0.6, 0.35
photo = Image.open("public/landing/real/s3-fan-blanks.webp").convert("RGB")
W, H = photo.size
im = np.asarray(photo).astype(np.float32)
left, below = round(W * LEFT), round(H * BELOW)
ys, xs = np.mgrid[0 : H + below, -left:W].astype(np.float32)


def blur(a, radius):
    a = np.clip(a, 0, 255).astype(np.uint8)
    return np.asarray(Image.fromarray(a).filter(ImageFilter.GaussianBlur(radius))).astype(np.float32)


def take(a, x, y):
    x, y = np.clip(x, 0, a.shape[1] - 1), np.clip(y, 0, a.shape[0] - 1)
    x0, y0 = x.astype(int), y.astype(int)
    x1, y1 = np.minimum(x0 + 1, a.shape[1] - 1), np.minimum(y0 + 1, a.shape[0] - 1)
    u, v = (x - x0)[..., None], (y - y0)[..., None]
    return (a[y0, x0] * (1 - u) + a[y0, x1] * u) * (1 - v) + (a[y1, x0] * (1 - u) + a[y1, x1] * u) * v


def bounce(x, length):
    x = np.abs(x) % (2 * length)
    return np.where(x > length, 2 * length - x, x)


def soft(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return (t * t * (3 - 2 * t))[..., None]


# The table's back edge and its front one, as the photograph has them.
back = 457 - 0.257 * xs
front = 935 + 0.542 * xs
off_left = np.maximum(-xs, 0)
off_below = np.maximum(ys - (H - 1), 0)

# Its top: the light of the nearest row or column, going down slowly, and the metal's own scratches.
column = blur(np.repeat(im[:, :24].mean(1, keepdims=True), 40, 1), 12)[:, 20]
share = np.clip((ys - back) / np.maximum(front - back, 1), 0, 1)
at_edge = 457 + share * (935 - 457)
side = take(column[:, None], np.zeros_like(xs), at_edge)
row = blur(np.repeat(im[-12:, :].mean(0, keepdims=True), 40, 0), 26)[20]
foot = take(row[None], xs, np.zeros_like(xs))
top = np.where((ys >= H)[..., None], foot, side)
fall = np.exp(-off_left / 620 - off_below / 900)[..., None]
patch = im[800:1100, 335:640]
grain = patch - blur(patch, 9)
detail = take(grain, bounce(xs + 40, 303), bounce(ys, 298))
top = top * (0.35 + 0.65 * fall) + detail * (0.35 + 0.5 * fall)

# Along the front edge the picture is slid along that edge; under it is the dark.
slide = bounce(xs, 540) - xs
rail = take(im, xs + slide, ys + 0.542 * slide)
under = take(blur(im, 10), xs + slide, ys + 0.542 * slide)
gone = np.exp(-np.maximum(ys - front - 90, 0) / 260 - off_left / 1200)[..., None]
under = under * (0.25 + 0.6 * gone)
depth = ys - front

# Behind the table: the hall, out of focus, darker the further it is from the lamp.
far_off = blur(np.pad(im[:170], ((90, 90), (90, 90), (0, 0)), "symmetric"), 26)[90:-90, 90:-90]
hall = take(far_off, bounce(xs * 0.7, 420), np.minimum(ys * 0.4, 168))
hall *= np.exp(-np.maximum(ys - 260, 0) / 300)[..., None]
floor = np.array([25, 22, 18], np.float32)
hall = floor + (hall - floor) * np.exp(-off_left / 700)[..., None] * 0.9

out = top + (rail - top) * soft(depth, -44, -22)
out = out + (under - out) * soft(depth, 60, 95)
out = hall + (out - hall) * soft(ys - back, -5, 5)
# Past the corner, where both edges meet, there is only the hall.
corner = -600
out = out + (hall - out) * (1 - soft(xs, corner - 6, corner + 22))
# The photograph itself; where it runs out behind and under the table it gives way softly.
inside = (xs >= 0) & (ys < H)
behind = soft(xs, 0, 130) * (1 - soft(ys - back, -14, -4))
beneath = soft(xs, 0, 150) * soft(H - ys, 0, 110) * soft(depth, 30, 60)
table = 1 - np.maximum(1 - soft(ys - back, -14, -4), soft(depth, 30, 60))
keep = np.clip(behind + beneath + table, 0, 1) * inside[..., None]
whole = np.zeros_like(out)
whole[:H, left:] = im
out = out + (whole - out) * keep
Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).resize(
    (round((W + left) * 0.8), round((H + below) * 0.8)), Image.LANCZOS
).save("public/landing/real/s3-round.webp", quality=82, method=6)
