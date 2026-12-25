"""Draws the light on the two sheets of the public pages: the cup's template (/huong-dan-thiet-ke) and the proof
(/mau-in-thu), and the pile of printed sheets under a proof that has been approved.

    python scripts/light-sheets.py [template] [proof]

What is printed on them is drawn as paths in the page (components/storefront/content/design, .../samples), so it is
sharp in every window and takes the visitor's ink. What a path cannot do without a filter is soft, and soft pictures may
be small. The template is in millimetres, from the centre its arcs are drawn from; the proof in the page's drawing unit.
Needs numpy and Pillow.
"""

import pathlib
import sys

import numpy as np
from PIL import Image

OUT = pathlib.Path(__file__).resolve().parent.parent / "public/print"

# The board, as in template.ts: its two arcs, and at its sides a strip of one width past the print.
OUTER, INNER, HALF, GLUE = 345.0, 219.0, 0.4125, 5.1
# The drawing's box, and the room the shadow takes round it.
LEFT, TOP, WIDE, HIGH = -144.0, -346.0, 288.0, 148.5
ROOM = 14.0
UNIT = 2.5

rng = np.random.default_rng(3)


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


def grid(room):
    """The middles of the picture's points, in millimetres."""
    wide, high = int((WIDE + 2 * room) * UNIT), int((HIGH + 2 * room) * UNIT)
    y, x = np.mgrid[0:high, 0:wide].astype(np.float32)
    return (x + 0.5) / UNIT - room + LEFT, (y + 0.5) / UNIT - room + TOP


def board(x, y):
    """1 on the board, 0 off it."""
    radius, angle = np.hypot(x, y), np.arctan2(x, -y)
    # Past the ray the print ends on, the strip is measured straight across.
    past = radius * np.sin(np.abs(angle) - HALF)
    return ((radius <= OUTER) & (radius >= INNER) & (past <= GLUE)).astype(np.float32)


def write(name, colour, alpha, fine=80):
    picture = np.zeros((*alpha.shape, 4), np.uint8)
    picture[..., :3] = colour
    picture[..., 3] = np.clip(alpha * 255 + rng.uniform(-0.5, 0.5, alpha.shape), 0, 255).round()
    Image.fromarray(picture).save(OUT / name, quality=80, alpha_quality=fine, method=6, exact=True)


def shadow():
    """Close and dark where the board touches, wide and soft at its ends, which stand off a little."""
    x, y = grid(ROOM)
    cast = lambda dx, dy, sigma: blur(board(x - dx, y - dy), sigma * UNIT)
    ends = np.clip((np.abs(x) / 143) ** 3, 0, 1)
    touch = 0.34 * cast(0.3, 0.5, 0.7)
    lift = 0.27 * cast(1.4, 3.2, 3.2)
    raised = 0.2 * ends * cast(2.2, 5.6, 4.6)
    write("template-shadow.webp", (22, 26, 30), 1 - (1 - touch) * (1 - lift) * (1 - raised))


def shade():
    """The light comes from the upper left: it falls off to the lower right, more where the board bends down."""
    x, y = grid(0)
    on = board(x, y)
    across, down = (x - LEFT) / WIDE, (y - TOP) / HIGH
    cloud = blur(rng.standard_normal(x.shape).astype(np.float32), 9 * UNIT)
    fall = 0.075 * across**1.6 + 0.05 * down * across + 0.02 * down + 0.008 * cloud / cloud.std()
    # The thickness of the board, along the edges turned from the light.
    thick = np.clip(on - blur(board(x + 0.5, y + 0.6), 0.35 * UNIT), 0, 1)
    write("template-shade.webp", (24, 14, 10), on * np.clip(fall + 0.16 * thick, 0, 1))


# The proof, and the room its shadow takes round it.
PROOF = (24.0, 34.0)
PROOF_ROOM = 3.0
# The pile under it: as high as it is seen from the front.
PILE = 3.6


def sheet_grid(wide, high, room, unit):
    y, x = np.mgrid[0 : int((high + 2 * room) * unit), 0 : int((wide + 2 * room) * unit)].astype(np.float32)
    return (x + 0.5) / unit - room, (y + 0.5) / unit - room


def sheet(x, y):
    return ((x >= 0) & (x <= PROOF[0]) & (y >= 0) & (y <= PROOF[1])).astype(np.float32)


def proof_shadow(unit=16):
    """A sheet that lies almost flat: close along its edges, wider at the foot, where its corners stand off."""
    x, y = sheet_grid(*PROOF, PROOF_ROOM, unit)
    cast = lambda dx, dy, sigma: blur(sheet(x - dx, y - dy), sigma * unit)
    corner = np.clip(y / PROOF[1], 0, 1) ** 4 * np.clip(np.abs(x / PROOF[0] - 0.5) * 2, 0, 1) ** 2
    touch = 0.42 * cast(0.05, 0.08, 0.12)
    lift = 0.34 * cast(0.22, 0.42, 0.5)
    raised = 0.34 * corner * cast(0.4, 0.95, 0.75)
    write("proof-shadow.webp", (18, 3, 7), 1 - (1 - touch) * (1 - lift) * (1 - raised))


def noise(shape, sigma):
    """Soft noise of one strength up to the edges: drawn on a larger field than is taken of it."""
    room = int(sigma * 3) + 1
    field = blur(rng.standard_normal([side + 2 * room for side in shape]).astype(np.float32), sigma)
    field = field[room : room + shape[0], room : room + shape[1]]
    return field / field.std()


def proof_shade(unit=16):
    """The light comes from the upper left; the paper is not quite flat, and bends down at its foot.

    So faint a shade has twenty greys: kept to the last point, the roundings between them read as the paper's tooth."""
    x, y = sheet_grid(*PROOF, 0, unit)
    across, down = x / PROOF[0], y / PROOF[1]
    fall = 0.03 * across**1.5 + 0.045 * down**3 + 0.03 * across * down
    fall += 0.006 * noise(x.shape, 3 * unit)
    thick = np.clip(across * PROOF[0] - (PROOF[0] - 0.05), 0, 1) + np.clip(down * PROOF[1] - (PROOF[1] - 0.05), 0, 1)
    write("proof-shade.webp", (24, 14, 10), np.clip(fall + 0.014 + 3 * thick * 0.2, 0, 1), 100)


def proof_pile(unit=40):
    """Printed sheets from the front, one on the other, none lying quite like the next; below them their shadow."""
    room = 2.5
    wide, high = int((PROOF[0] + 2 * room) * unit), int((PILE + room) * unit)
    y, x = np.mgrid[0:high, 0:wide].astype(np.float32)
    x, y = (x + 0.5) / unit - room, (y + 0.5) / unit
    light = np.zeros((high, wide), np.float32)
    solid = np.zeros((high, wide), np.float32)
    top = 0.0
    while top < PILE - 0.02:
        thick = float(np.clip(rng.normal(0.082, 0.014), 0.055, 0.12))
        foot = min(PILE, top + thick)
        left, right = rng.normal(0, 0.032), PROOF[0] + rng.normal(0, 0.032)
        wave = 0.007 * np.sin(x * rng.uniform(0.1, 0.3) + rng.uniform(0, 6.3))
        here = np.clip((y - top - wave) * unit + 0.5, 0, 1) * np.clip((foot + wave - y) * unit + 0.5, 0, 1)
        here *= np.clip((x - left) * unit + 0.5, 0, 1) * np.clip((right - x) * unit + 0.5, 0, 1)
        # An edge catches the light at its top and lies in the shade of the next one's.
        edge = rng.normal(0.965, 0.016) - 0.26 * np.clip((y - top) / thick, 0, 1) ** 3
        light = np.where(here > 0, light * (1 - here) + edge * here, light)
        solid = np.maximum(solid, here)
        top = foot
    down = y / PILE
    light *= 0.965 - 0.08 * down - 0.05 * np.clip(x / PROOF[0], 0, 1)
    light *= 1 - 0.45 * np.exp(-y / 0.06)
    inside = lambda dx, dy: ((x - dx >= 0) & (x - dx <= PROOF[0]) & (y - dy <= PILE)).astype(np.float32)
    dark = 1 - (1 - 0.62 * blur(inside(0, 0.05), 0.1 * unit)) * (1 - 0.5 * blur(inside(0.4, 0.6), 0.62 * unit))
    # It fades out under the sheet on top: the picture ends there.
    dark *= np.clip(y / 0.9, 0, 1)
    alpha = solid + dark * (1 - solid)
    paper, shadow = np.array([255, 251, 243], np.float32), np.array([18, 3, 7], np.float32)
    share = (solid / np.maximum(alpha, 1e-4))[..., None]
    colour = light[..., None] / np.maximum(solid, 1e-4)[..., None] * paper * share + shadow * (1 - share)
    picture = np.dstack([np.clip(colour, 0, 255), alpha * 255]).round().astype(np.uint8)
    Image.fromarray(picture).save(OUT / "proof-pile.webp", quality=82, alpha_quality=85, method=6, exact=True)


if __name__ == "__main__":
    wanted = sys.argv[1:] or ["template", "proof"]
    if "template" in wanted:
        shadow()
        shade()
    if "proof" in wanted:
        proof_shadow()
        proof_shade()
        proof_pile()
