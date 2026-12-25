"""Cuts the payment page's slip out of paper: its three parts, perforated where they meet, and the shadow they throw.

    python scripts/cut-payment-slip.py

Real holes and a real tear need a shape cut out of the paper and light on its edges. In a stylesheet that is a mask and
a filter, each a program the browser builds in mid-scroll; a picture is neither. The sizes are those of
components/storefront/content/payment/slip.module.css, in units of the page's drawings (`--u`). Needs numpy and Pillow.
"""

import pathlib

import numpy as np
from PIL import Image, ImageFilter

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "public/print"

WIDE, HIGH = 25.5, 24.0
# Room round a part for the fibres the tear leaves standing.
ROOM = 0.25
HOLES, HOLE = 26, 0.2
PITCH = HIGH / HOLES
# Pixels a unit while it is drawn, and in the picture.
FINE, UNIT = 84, 42

STOCK = np.array([253, 252, 247], np.float32)
rng = np.random.default_rng(11)


def blur(field, sigma):
    """A Gaussian by three box means, on floats: Pillow's own keeps to whole greys."""
    size = max(1, int(round(sigma * 1.88)) | 1)
    for _ in range(3):
        for axis in (0, 1):
            padded = np.pad(field, [(size // 2 + 1, size // 2) if a == axis else (0, 0) for a in (0, 1)], mode="edge")
            total = np.cumsum(padded, axis=axis, dtype=np.float64)
            top = np.take(total, range(size, total.shape[axis]), axis=axis)
            low = np.take(total, range(0, total.shape[axis] - size), axis=axis)
            field = (top - low) / size
    return field.astype(np.float32)


def noise(shape, sigma):
    field = blur(rng.standard_normal(shape).astype(np.float32), sigma)
    return field / field.std()


def tear(y, seed):
    """How far the paper stands out past the line of the holes, down the edge: never short of it, so two parts close."""
    own = np.random.default_rng(seed)
    rough = np.interp(y, np.linspace(0, HIGH, 900), np.abs(own.standard_normal(900)) ** 1.5)
    slow = np.interp(y, np.linspace(0, HIGH, 160), own.uniform(0, 1, 160))
    return 0.018 + 0.026 * rough * slow + 0.03 * slow


def part(torn_left, torn_right, seed):
    wide, high = int((WIDE + 2 * ROOM) * FINE), int((HIGH + 2 * ROOM) * FINE)
    y, x = np.mgrid[0:high, 0:wide].astype(np.float32)
    x, y = (x + 0.5) / FINE - ROOM, (y + 0.5) / FINE - ROOM
    left = -tear(y[:, :1], seed) if torn_left else np.zeros((high, 1))
    right = WIDE + (tear(y[:, :1], seed + 1) if torn_right else 0)
    inside = (x >= left) & (x <= right) & (y >= 0) & (y <= HIGH)
    near = (y / PITCH) % 1 - 0.5
    for torn, edge in ((torn_left, 0), (torn_right, WIDE)):
        if torn:
            inside &= np.hypot(x - edge, near * PITCH) > HOLE
    shape = inside.astype(np.float32)

    # Light from the upper left on the thickness of the sheet, and on the little rise the punch leaves round a hole.
    thick = blur(shape, 0.028 * FINE)
    slope = np.gradient(thick, axis=1) + 0.8 * np.gradient(thick, axis=0)
    edge = slope * FINE * 0.032
    # The sheet is not quite flat: it falls off to the lower right, and dips where it was perforated.
    fall = -0.012 * (x / WIDE) - 0.018 * (y / HIGH) - 0.012 * (x / WIDE) * (y / HIGH)
    for torn, at in ((torn_left, 0), (torn_right, WIDE)):
        if torn:
            way = np.abs(x - at)
            fall -= 0.026 * np.exp(-((way / 0.55) ** 2)) - 0.008 * np.exp(-(((way - 1.1) / 0.6) ** 2))
    cloud = 0.0022 * noise(shape.shape, 1.6 * FINE) + 0.0012 * noise(shape.shape, 0.16 * FINE)
    # No grain: a sheet this pale comes out of the file as squares where there is any.
    light = 1 + fall + cloud + np.clip(edge, -0.16, 0.05)

    colour = np.clip(STOCK * light[..., None], 0, 255)
    alpha = blur(shape, 0.8) * 255
    picture = np.dstack([colour, alpha]).round().astype(np.uint8)
    size = (wide * UNIT // FINE, high * UNIT // FINE)
    return Image.fromarray(picture).convert("RGBa").resize(size, Image.LANCZOS).convert("RGBA")


def near_edge():
    """The same holes from so near that one of them is the picture: a strip that repeats of what is not the paper: the
    ground above the tear and in the holes, and the shade on the paper's rim. The paper is the page's own white."""
    unit, wide, high = 60, 6.0, 2.6
    line, hole = 0.55, 1.22
    y, x = np.mgrid[0 : int(high * unit), 0 : int(wide * unit)].astype(np.float32)
    x, y = (x + 0.5) / unit, (y + 0.5) / unit
    own = np.random.default_rng(5)
    turns = np.arange(1, 90)
    waves = own.standard_normal(89) / turns**0.62
    phases = own.uniform(0, 2 * np.pi, 89)
    rough = sum(w * np.cos(2 * np.pi * n * x[0] / wide + p) for n, w, p in zip(turns, waves, phases))
    torn = line + 0.045 * rough / rough.std()
    shape = ((y >= torn[None, :]) & (np.hypot(x - wide / 2, y - line) > hole)).astype(np.float32)
    tiled = np.tile(shape, (1, 3))
    thick = blur(tiled, 0.05 * unit)
    slope = 0.5 * np.gradient(thick, axis=1) + np.gradient(thick, axis=0)
    cut = slice(shape.shape[1], 2 * shape.shape[1])
    shade = np.clip(-slope * unit * 0.05, 0, 0.2)[:, cut]
    # Past the line the fibres thin out, and let a little of the ground through.
    ground = 1 - blur(tiled, 1.1)[:, cut]
    alpha = ground + shade * (1 - ground)
    kraft, ink = np.array([185, 137, 88], np.float32), np.array([32, 20, 15], np.float32)
    colour = (kraft * ground[..., None] + ink * (shade * (1 - ground))[..., None]) / np.maximum(alpha, 1e-4)[..., None]
    return Image.fromarray(np.dstack([colour, alpha * 255]).round().clip(0, 255).astype(np.uint8))


def shadow():
    """Close and dark where the sheet touches, wide and soft where its corners stand off a little."""
    unit = 20
    room = 3.0
    wide, high = int((WIDE + 2 * room) * unit), int((HIGH + 2 * room) * unit)
    y, x = np.mgrid[0:high, 0:wide].astype(np.float32)
    x, y = (x + 0.5) / unit - room, (y + 0.5) / unit - room

    def cast(dx, dy, sigma, grow=0.0):
        box = ((x >= dx - grow) & (x <= WIDE + dx + grow) & (y >= dy - grow) & (y <= HIGH + dy + grow)).astype(np.float32)
        return blur(box, sigma * unit)

    touch = 0.42 * cast(0.06, 0.1, 0.12)
    lift = 0.3 * cast(0.35, 0.75, 0.75, -0.1)
    corner = np.clip(((x / WIDE - 0.5) * 2) ** 2 * ((y / HIGH - 0.5) * 2) ** 2, 0, 1) * (y > 0)
    raised = 0.24 * corner * cast(0.5, 1.15, 0.9, -0.2)
    alpha = 1 - (1 - touch) * (1 - lift) * (1 - raised)
    alpha = np.clip(alpha * 255 + rng.uniform(-0.5, 0.5, alpha.shape), 0, 255)
    picture = np.zeros((high, wide, 4), np.uint8)
    picture[..., :3] = (38, 20, 10)
    picture[..., 3] = alpha.round()
    return Image.fromarray(picture)


if __name__ == "__main__":
    for number, (left, right) in enumerate(((False, True), (True, True), (True, False)), 1):
        part(left, right, 40 + 10 * number).save(
            OUT / f"payment-slip-{number}.webp", quality=88, alpha_quality=100, method=6
        )
    near_edge().save(OUT / "payment-slip-edge.webp", lossless=True, method=6)
    shadow().save(OUT / "payment-slip-shadow.webp", quality=80, alpha_quality=80, method=6, exact=True)
