"""The office photograph a second time, with the desk lamp out: `s1-office-window-off.webp` for the contact page.

Nothing is painted in. The hall behind the glass keeps its own light, which now is the only light there is: it comes over the
sill on to the desk and round the cup from the right. The lamp stood on the left, so the cup's own picture turned about its
axis is the cup in that light: lit where it faces the glass, and inside its mouth on the wall across from it. The desk keeps
its grain; the lamp's pool and the cup's shadow go with the lamp.
"""

import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

photo = Image.open("public/landing/real/s1-office-window.webp").convert("RGB")
W, H = photo.size
im = (np.asarray(photo).astype(np.float32) / 255) ** 2.2
ys, xs = np.mgrid[0:H, 0:W].astype(np.float32)
LUMA = np.array([0.2126, 0.7152, 0.0722], np.float32)


def area(points, radius):
    """A soft-edged area of the picture, 0 to 1."""
    mask = Image.new("L", (W, H))
    ImageDraw.Draw(mask).polygon(points, fill=255)
    return np.asarray(mask.filter(ImageFilter.GaussianBlur(radius))).astype(np.float32)[..., None] / 255


def blur(a, radius):
    """A wide blur: three running means one after another, down and across (Pillow's own do not take floats)."""
    size = 2 * (radius // 2) + 1
    for axis in (0, 1) * 3:
        ends = [(0, 0)] * 3
        ends[axis] = (size // 2 + 1, size // 2)
        sums = np.cumsum(np.pad(a, ends, "edge").astype(np.float64), axis)
        n = a.shape[axis]
        a = (np.take(sums, np.arange(size, n + size), axis) - np.take(sums, np.arange(n), axis)) / size
    return a


def soft(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return (t * t * (3 - 2 * t))[..., None]


def spread(a, known, radius):
    """`a` where it is known, and out from there into what is not."""
    near = blur(a * known, radius) / np.maximum(blur(known, radius), 1e-4)
    return a * known + near * (1 - known)


# The cup's outline, measured on the photograph: the lip's far edge and the foot are ellipses, the wall two straight lines.
def left(y):
    return 0.1301 * y + 354.5


def right(y):
    return 880.8 - 0.15 * y


def outline(inset=0.0):
    round_ = np.sqrt(1 - np.linspace(-1, 1, 160) ** 2)
    lip = [(611 + 172.4 * t, 716.2 - 26.6 * r) for t, r in zip(np.linspace(-1, 1, 160), round_)]
    under = [(782, 721), (777, 725), (772.5, 729), (right(737), 737), (right(1073), 1073)]
    foot = [(607 + 112.4 * t, 1073 - 2.1 * t + 31.7 * r) for t, r in zip(np.linspace(1, -1, 160), round_)]
    back = [(left(1073), 1073), (left(737), 737), (445.5, 730.5), (441, 727), (438.7, 722)]
    points = np.array(lip + under + foot + back)
    middle = np.array([610, 890])
    away = points - middle
    return middle + away * (1 - inset / np.hypot(*away.T))[:, None]


def cut(points):
    """The area within `points`, its edge as fine as a photograph's."""
    large = Image.new("L", (W * 2, H * 2))
    ImageDraw.Draw(large).polygon([(2 * x + 1, 2 * y + 1) for x, y in points], fill=255)
    small = large.resize((W, H), Image.BOX).filter(ImageFilter.GaussianBlur(0.6))
    return np.asarray(small).astype(np.float32)[..., None] / 255


cup = cut(outline())
glass = area([(487, 0), (W, 0), (W, 888), (780, 787), (487, 752)], 1.5)
desk = area([(0, 884), (262, 850), (330, 845), (460, 856), (780, 884), (W, 1002), (W, H), (0, H)], 2)
mouth = area([(0, 166), (150, 134), (322, 106), (338, 118), (326, 132), (200, 170), (90, 190), (0, 199)], 2.5)

# What stands behind the cup, without the dark line the picture draws round it.
free = (cut(outline(-8)) < 0.004).astype(np.float32)
room = spread(im, free, 9)
grey = (room @ LUMA)[..., None]
cool = np.array([0.92, 0.99, 1.1], np.float32)
warm = np.array([1.06, 1.0, 0.9], np.float32)

# The corner: what stood nearest the lamp loses most.
away = np.hypot(xs - 160, (ys - 170) * 1.1)
corner = (0.55 * grey + 0.45 * room) * cool * (0.26 + 0.6 * soft(away, 60, 760))
corner = corner + (0.012 * cool + 0.02 * grey * cool - corner) * mouth

# The desk: its grain, on the light that comes over the sill.
own = blur(grey * desk, 14) / np.maximum(blur(desk, 14), 0.02)
grain = np.clip(grey / np.maximum(own, 0.002), 0.5, 1.8)
# Where the lamp threw the cup's shadow its edge is left in the grain: the desk goes on with a piece from further right.
thrown = area([(640, 1020), (1180, 1020), (1260, 1120), (960, 1215), (560, 1190), (600, 1100)], 18)
grain += (np.roll(grain, -640, axis=1) - grain) * thrown
sill = 884 + 0.079 * np.maximum(xs - 780, 0)
near = np.exp(-np.maximum(ys - sill, 0) / 210)[..., None]
light = 0.0125 + 0.058 * near * (0.2 + 0.8 * soft(xs, 300, 1500))
top = grain * light * (cool * (1 - near) + warm * near)
# The cup keeps the hall's light from what lies before it, on the side away from the glass.
shadow = area([(500, 1070), (716, 1086), (640, 1150), (300, 1236), (90, 1240), (240, 1150)], 34)
top *= 1 - 0.42 * shadow
contact = np.exp(-(((xs - 604) / 132) ** 2 + ((ys - 1098) / 13) ** 2))[..., None]
top *= 1 - 0.7 * contact

hall = (0.15 * grey + 0.85 * room) * 0.74
# Its lamps stay lamps.
hall = hall + (room * 0.85 - hall) * soft(grey[..., 0], 0.6, 0.85) * (1 - soft(ys, 210, 225))

# The cup turned about its axis, row by row; the dark line round it stays out of it.
lip = (cup > 0.6) & ((cut(outline(7)) > 0.99) | ((im @ LUMA)[..., None] > 0.2))
inside = np.where(ys[..., None] > 748, cut(outline(5)) > 0.99, lip).astype(np.float32)
paper = spread(im, inside, 7)
axis = 611 + (0.5 * (left(ys) + right(ys)) - 611) * soft(ys, 728, 760)[..., 0]
at = np.clip(2 * axis - xs, 0, W - 2)
whole = np.floor(at).astype(int)
part = (at - whole)[..., None]
row = ys.astype(int)
turned = paper[row, whole] * (1 - part) + paper[row, whole + 1] * part
facing = np.clip((xs - left(np.maximum(ys, 737))) / (right(np.maximum(ys, 737)) - left(np.maximum(ys, 737))), 0, 1)
facing = soft(facing, 0, 1)
tone = (turned @ LUMA)[..., None]
wall = tone * (cool * (1 - facing) + warm * facing) * (0.36 + 0.3 * facing)
# Its foot stands lower than the sill.
wall = wall * (1 - 0.22 * soft(ys, 860, 1100))

out = corner * (1 - glass) + hall * glass
out = out * (1 - desk) + top * desk
out = out * (1 - cup) + wall * cup
# A little noise keeps the dark from falling into bands.
out = 255 * np.clip(out, 0, 1) ** (1 / 2.2) + np.random.default_rng(3).normal(0, 0.7, (H, W, 1))
to = sys.argv[1] if len(sys.argv) > 1 else "public/landing/plates/s1-office-window-off.webp"
Image.fromarray(np.clip(out + 0.5, 0, 255).astype(np.uint8)).save(to, quality=82, method=6)
