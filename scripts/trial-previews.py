"""Draws the previews the trial data stands in for the design tool's with, from the stills of our own printed products.

    python scripts/trial-previews.py

The tool answers a square with the product in its middle, 78 % as high as the square (viewer3d/staging.ts, FIT_MARGIN);
the stills are tall, with room for a page's words. Made again whenever the stills are (scripts/product-stills.py).
"""

from pathlib import Path

from PIL import Image

PRINT = Path(__file__).resolve().parent.parent / "public" / "print"
SIDE = 800
HIGH = 0.78

STILLS = {
    name: f"product-{name}"
    for name in ("cup-paper-white", "cup-kraft", "cup-pet", "cup-pp", "bag-kraft-brown", "bag-kraft-white")
} | {"cup-paper-everyday": "cup-front-thuong"}

for name, picture in STILLS.items():
    still = Image.open(PRINT / f"{picture}.webp").convert("RGBA")
    # The shade at the foot is no part of the product; the wall of a clear cup is, though it holds hardly any light back.
    least = 40 if name == "cup-pet" else 150
    left, top, right, foot = still.getchannel("A").point(lambda a: 255 if a > least else 0).getbbox()
    side = round((foot - top) / HIGH)
    x, y = (left + right - side) // 2, (top + foot - side) // 2
    still.crop((x, y, x + side, y + side)).resize((SIDE, SIDE), Image.LANCZOS).save(
        PRINT / f"design-{name}.webp", quality=84, alpha_quality=90, method=6
    )
