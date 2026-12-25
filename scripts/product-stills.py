"""Puts the sheets of `product-stills.browser.js` together again and writes the stills of the products.

    python scripts/product-stills.py <name>=<window.jpg> ...

A sheet named `product-...` is one still. A sheet named `shelf-...` is the bare product: with the printed one of the same
name it makes the picture of the products page's opening, bare above printed (`products/shelf.module.css`), so the two
cannot come apart on a slow line.
"""

import sys

import numpy as np
from PIL import Image

WIDTH, HEIGHT = 1080, 1560
FOLDER = "public/print"


def still(path: str) -> Image.Image:
    sheet = np.asarray(Image.open(path).convert("L")).astype(float)
    # What the 256 greys of the ramp came out as: a screen's own profile bends them a little.
    ramp = sheet[HEIGHT + 8 : HEIGHT + 32].mean(axis=0)
    seen = np.maximum.accumulate([ramp[level * 16 + 4 : level * 16 + 12].mean() for level in range(256)])
    parts = [
        np.interp(sheet[:HEIGHT, part * WIDTH : (part + 1) * WIDTH], seen, np.arange(256))
        for part in range(4)
    ]
    cover = parts[3]
    cover[cover < 3] = 0
    cover[cover > 251.5] = 255
    picture = np.stack(parts, axis=-1)
    picture[cover == 0] = 0
    return Image.fromarray(np.round(picture).astype(np.uint8), "RGBA")


def save(picture: Image.Image, name: str) -> None:
    picture.save(f"{FOLDER}/{name}.webp", quality=84, alpha_quality=90, method=6)


stills = {name: still(path) for name, path in (each.split("=", 1) for each in sys.argv[1:])}
for name, picture in stills.items():
    if name.startswith("product-"):
        save(picture, name)
        continue
    both = Image.new("RGBA", (WIDTH, 2 * HEIGHT))
    both.paste(picture, (0, 0))
    both.paste(stills[name.replace("shelf-", "product-", 1)], (0, HEIGHT))
    save(both, name)
