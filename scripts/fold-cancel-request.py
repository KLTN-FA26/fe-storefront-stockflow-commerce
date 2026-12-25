"""Makes the sheet the cancellation page's request is written on: paper folded in four and opened again, on its shadow.

    python scripts/fold-cancel-request.py

Folds are light: every panel of a sheet that was folded lies at its own angle. In a stylesheet that is a stack of
gradients, which a browser builds in mid-scroll; a picture is not. The sizes are those of
components/storefront/content/cancel/request.module.css, in units of the page's drawings (`--u`). Needs numpy and Pillow.
"""

import pathlib
import runpy

import numpy as np
from PIL import Image

HERE = pathlib.Path(__file__).resolve().parent
OUT = HERE.parent / "public/print"
blur = runpy.run_path(str(HERE / "cut-payment-slip.py"), run_name="tools")["blur"]

WIDE, PANEL, PANELS = 46.0, 8.6, 4
HIGH = PANEL * PANELS
# Room round the sheet for its shadow.
ROOM = 3.0
UNIT = 28
STOCK = np.array([253, 252, 247], np.float32)
rng = np.random.default_rng(23)


def noise(shape, sigma):
    field = blur(rng.standard_normal(shape).astype(np.float32), sigma)
    return field / field.std()


def main():
    wide, high = int((WIDE + 2 * ROOM) * UNIT), int((HIGH + 2 * ROOM) * UNIT)
    y, x = np.mgrid[0:high, 0:wide].astype(np.float32)
    x, y = (x + 0.5) / UNIT - ROOM, (y + 0.5) / UNIT - ROOM
    # How high the sheet stands off the table, down its length: up at the outer folds, down at the middle one.
    folds = np.array([0, 1, 2, 3, 4]) * PANEL
    stands = np.array([0.10, 0.62, 0.06, 0.55, 0.16])
    lift = np.interp(y, folds, stands)
    # What is nearer looks wider, by very little; and nothing cut by hand is quite straight.
    out = 0.26 * (lift - 0.3)
    left, right = -out, WIDE + out * 0.8
    shape = np.clip(np.minimum(np.minimum(x - left, right - x), np.minimum(y, HIGH - y)) * UNIT + 0.5, 0, 1)

    # Light from above: near a fold the paper still stands up, bright where it faces up the page and in half shade where
    # it faces down it; between the folds it has gone flat again.
    tilt = sum(
        up * np.sign(fold * PANEL - y) * np.exp(-np.abs(y - fold * PANEL) / 0.8) for fold, up in ((1, 1), (2, -1), (3, 1))
    )
    light = 1 - 0.026 * tilt * (0.86 + 0.14 * x / WIDE)
    # A fold is a broken line of fibres: a thin light ridge on the outer ones, a thin dark one in the middle.
    for fold, sign in ((1, 1), (2, -1), (3, 1)):
        way = y - fold * PANEL - 0.012 * np.sin(x * 0.7 + fold)
        light += sign * 0.022 * np.exp(-((way / 0.045) ** 2)) - sign * 0.018 * np.exp(-(((way - 0.12 * sign) / 0.1) ** 2))
    light -= 0.010 * (x / WIDE)
    # No grain of its own: a sheet this pale comes out of the file as squares where there is any.
    light += 0.0024 * noise(shape.shape, 2.2 * UNIT)
    colour = np.clip(STOCK * (light / 1.012)[..., None], 0, 255)

    # Its shadow: dark and close where it touches, wide where a fold stands up.
    near = blur(np.roll(shape, (int(0.16 * UNIT), int(0.05 * UNIT)), (0, 1)), 0.18 * UNIT)
    wide_one = blur(np.roll(shape, (int(1.05 * UNIT), int(0.2 * UNIT)), (0, 1)), 0.85 * UNIT)
    shade = np.clip(0.20 * near + 0.30 * wide_one * (0.55 + 0.9 * lift), 0, 0.5)

    alpha = shape + (1 - shape) * shade
    ground = np.array([38, 24, 15], np.float32)
    mixed = (colour * shape[..., None] + ground * ((1 - shape) * shade)[..., None]) / np.maximum(alpha, 1e-4)[..., None]
    picture = np.dstack([mixed.clip(0, 255), alpha * 255]).round().astype(np.uint8)
    Image.fromarray(picture).save(OUT / "cancel-request.webp", quality=94, alpha_quality=96, method=6)
    print(picture.shape)


main()
