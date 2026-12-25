"""Draws the soft darks of the home page's film as small pictures (public/landing/shade).

    python scripts/bake-shades.py

A gradient, a mask or a blur in a stylesheet is a program the browser builds the first time it meets it, a quarter of a
second in mid-scroll; a picture stretched over the same place is not. Needs numpy and Pillow.
"""

import pathlib

import numpy as np
from PIL import Image, ImageFilter

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "public/landing/shade"
OUT.mkdir(exist_ok=True)
rng = np.random.default_rng(7)


def smooth(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


def save(name, colour, alpha, quality=90):
    """`alpha` 0 to 1; half a step of noise keeps the dark from showing its steps when it is stretched."""
    alpha = np.clip(alpha * 255 + rng.uniform(-0.5, 0.5, alpha.shape), 0, 255)
    picture = np.zeros((*alpha.shape, 4), np.uint8)
    picture[..., :3] = colour
    picture[..., 3] = np.round(alpha)
    Image.fromarray(picture).save(OUT / f"{name}.webp", quality=quality, alpha_quality=100, method=6, exact=True)


# Out of the header into the picture.
y = np.linspace(0, 1, 256)[:, None] * np.ones((1, 64))
save("head", (15, 13, 11), 0.9 * (1 - smooth(y)) ** 1.6)


def ellipse(size, box, blur, scale=1.0):
    width, height = size
    ys, xs = np.mgrid[0:height, 0:width]
    x, y, rx, ry = box
    inside = (((xs + 0.5) / width - x) / rx) ** 2 + (((ys + 0.5) / height - y) / ry) ** 2 <= 1
    picture = Image.fromarray((inside * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(blur))
    return np.asarray(picture, np.float32) / 255 * scale


# What the cup throws on the table: darkest right under its foot, then wide and soft, away from the light at its left. The
# picture is 1.5 wide and 0.24 high in shares of the cup's own (journey.module.css: `.cupShadow`).
size = (900, 180)
near = ellipse(size, (0.494, 0.40, 0.186, 0.10), 7, 0.95)
under = ellipse(size, (0.505, 0.46, 0.215, 0.17), 17, 0.62)
wide = ellipse(size, (0.60, 0.50, 0.29, 0.17), 30, 0.55)
save("cup", (6, 5, 4), 1 - (1 - near) * (1 - under) * (1 - wide))

# Round a page laid over another: the page is 0.8 of the picture's width and height, in its middle.
size = (320, 420)
sheet = np.zeros((size[1], size[0]), np.uint8)
sheet[int(size[1] * 0.108) : int(size[1] * 0.908), int(size[0] * 0.095) : int(size[0] * 0.895)] = 255
save("page", (8, 6, 4), np.asarray(Image.fromarray(sheet).filter(ImageFilter.GaussianBlur(9)), np.float32) / 255 * 0.62)

# The products' ground: the words' side goes dark, the lamp's light lies on the floor in front, the foot goes down.
width, height = 480, 222
ys, xs = np.mgrid[0:height, 0:width]
xs, ys = xs / width, ys / height
foot = smooth((ys - 0.76) / 0.24)
side = 0.72 * (1 - smooth((xs - 0.08) / 0.38))
glow = 0.17 * np.clip(1 - np.sqrt(((xs - 0.6) / 0.46) ** 2 + ((ys - 0.86) / 0.3) ** 2) / 0.72, 0, 1) ** 1.3
dark = 1 - (1 - foot) * (1 - side)
whole = 1 - (1 - dark) * (1 - glow)
colour = (np.array([18, 16, 14]) * dark[..., None] + np.array([255, 226, 186]) * (glow * (1 - dark))[..., None]) / whole[..., None].clip(1e-3)
picture = np.dstack([colour.clip(0, 255), (whole * 255 + rng.uniform(-0.5, 0.5, whole.shape)).clip(0, 255)]).round().astype(np.uint8)
Image.fromarray(picture).save(OUT / "ground.webp", quality=90, alpha_quality=100, method=6, exact=True)
