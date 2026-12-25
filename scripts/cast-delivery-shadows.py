"""What stands on the road of the delivery page: the truck's shadow, and the sheet it leaves behind with its own.

    python scripts/cast-delivery-shadows.py

The truck's rims and body are pictures cut out of the 3D scene (scripts/render-process-things.mjs) and carry no shadow. A blur
or a gradient in a stylesheet is a program the browser builds in mid-scroll; a picture is not. Needs numpy and Pillow.
"""

import pathlib

import numpy as np
from PIL import Image

OUT = pathlib.Path(__file__).resolve().parent.parent / "public/print"
rng = np.random.default_rng(3)


def blur(field, sigma):
    """A Gaussian by three box means, on floats: Pillow's own keeps to whole greys. `sigma` across and down."""
    for axis, spread in ((1, sigma[0]), (0, sigma[1])):
        size = max(1, int(round(spread * 1.88)) | 1)
        for _ in range(3):
            padded = np.pad(field, [(size // 2 + 1, size // 2) if a == axis else (0, 0) for a in (0, 1)], mode="edge")
            total = np.cumsum(padded, axis=axis, dtype=np.float64)
            top = np.take(total, range(size, total.shape[axis]), axis=axis)
            low = np.take(total, range(0, total.shape[axis] - size), axis=axis)
            field = (top - low) / size
    return field.astype(np.float32)


def over(*alphas):
    clear = 1.0
    for alpha in alphas:
        clear = clear * (1 - alpha)
    return 1 - clear


def dark(alpha, colour=(24, 14, 6)):
    """Half a step of noise keeps a soft edge from showing its steps."""
    picture = np.zeros((*alpha.shape, 4), np.uint8)
    picture[..., :3] = colour
    picture[..., 3] = np.clip(alpha * 255 + rng.uniform(-0.5, 0.5, alpha.shape), 0, 255).round()
    return Image.fromarray(picture)


def truck():
    """In pixels of truck-side.webp, 2400 wide, from (-160, 960) to (2620, 1130); the tyres touch the road at 1055."""
    left, top, wide, high = -160, 960, 2780, 170
    y, x = np.mgrid[0:high, 0:wide].astype(np.float32)
    x, y = x + left + 0.5, y + top + 0.5

    def lying(from_x, to_x, middle, half, sigma):
        return blur(((x > from_x) & (x < to_x) & (np.abs(y - middle) < half)).astype(np.float32), sigma)

    # Under the body light comes in from both sides; no light at all is under the tyres.
    body = 0.4 * lying(70, 2360, 1046, 14, (48, 8))
    air = 0.24 * lying(20, 2420, 1050, 26, (80, 18))
    wheels = (391, 1735)
    round_them = [0.5 * lying(at - 150, at + 160, 1051, 9, (42, 6)) for at in wheels]
    tyres = [0.95 * lying(at - 84, at + 84, 1055, 4, (18, 2.6)) for at in wheels]
    picture = dark(over(body, air, *round_them, *tyres))
    return picture.resize((wide // 2, high // 2), Image.LANCZOS)


# The sheet in units of the scene (`--s`), and the room round it for its shadow: left, top, right, foot.
SHEET = (50.0, 36.6)
ROOM = (4.0, 0.5, 0.3, 1.5)
UNIT = 38


def sheet():
    """A sheet of paper on its long edge on the road: lit from the upper right, a little bowed, darker toward its foot.

    Its right edge is where the truck's tail stands before it drives off: nothing of it may show past that line, not
    even a soft pixel of the edge.
    """
    fine = 2 * UNIT
    wide, high = (int(round((SHEET[at] + ROOM[at] + ROOM[at + 2]) * fine)) for at in (0, 1))
    y, x = np.mgrid[0:high, 0:wide].astype(np.float32)
    x, y = (x + 0.5) / fine - ROOM[0], (y + 0.5) / fine - ROOM[1]
    shape = ((x > 0) & (x < SHEET[0] - 0.12) & (y > 0) & (y < SHEET[1])).astype(np.float32)

    def noise(sigma):
        field = blur(rng.standard_normal(shape.shape).astype(np.float32), (sigma, sigma))
        return field / field.std()

    across, down = 1 - x / SHEET[0], y / SHEET[1]
    bow = 0.010 * np.cos((across - 0.22) * 2.6) - 0.016 * across - 0.012 * down
    foot = -0.045 * np.exp(-(((SHEET[1] - y) / 1.3) ** 2))
    cloud = 0.0022 * noise(1.7 * fine) + 0.0014 * noise(0.2 * fine)
    fibre = 0.004 * noise(2.4) + 0.006 * noise(1.0)
    thick = blur(shape, (0.035 * fine, 0.035 * fine))
    edge = np.clip((0.7 * np.gradient(thick, axis=0) - np.gradient(thick, axis=1)) * fine * 0.03, -0.14, 0.03)
    light = 1 + bow + foot + cloud + fibre + edge
    paper = np.clip(np.array([253, 252, 247], np.float32) * light[..., None], 0, 255)

    def lying(from_x, to_x, middle, half, sigma):
        box = ((x > from_x) & (x < to_x) & (np.abs(y - middle) < half)).astype(np.float32)
        return blur(box, (sigma[0] * fine, sigma[1] * fine))

    touch = 0.8 * lying(-0.1, 49.8, 36.62, 0.1, (0.25, 0.06))
    near = 0.5 * lying(-0.6, 49.4, 36.8, 0.28, (0.7, 0.16))
    wide_off = 0.34 * lying(-0.9, 49.0, 36.95, 0.55, (1.1, 0.36))
    # Nothing of it lies on the wall behind, which stands far off.
    ends = np.clip((y - 36.2) / 0.3, 0, 1) * np.clip((SHEET[0] - x) / 1.2, 0, 1)
    alpha = over(touch, near, wide_off) * ends
    cover = blur(shape, (0.8, 0.8))[..., None]
    whole = cover + alpha[..., None] * (1 - cover)
    colour = (paper * cover + np.array([24, 14, 6]) * alpha[..., None] * (1 - cover)) / whole.clip(1e-3)
    picture = np.dstack([colour, whole * 255]).round().clip(0, 255).astype(np.uint8)
    return Image.fromarray(picture).convert("RGBa").resize((wide // 2, high // 2), Image.LANCZOS).convert("RGBA")


if __name__ == "__main__":
    sheet().save(OUT / "delivery-record.webp", quality=86, alpha_quality=95, method=6)
    truck().save(OUT / "truck-side-shadow.webp", quality=80, alpha_quality=90, method=6, exact=True)
