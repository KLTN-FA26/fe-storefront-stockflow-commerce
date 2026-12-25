"""Makes the stocks of the materials page: white board and kraft as tiles that repeat without a seam, and for each what
shows of it through a flat ink, the places the ink misses, on a clear ground.

    python scripts/make-stocks.py

Needs numpy and Pillow.
"""

import pathlib

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = pathlib.Path(__file__).resolve().parent.parent / "public/print"
random = np.random.default_rng(20261224)


def cloud(side, long, high):
    """Unevenness about 0 with a spread of 1, `long` by `high` pixels large; both ends of the tile meet."""
    fy, fx = np.meshgrid(np.fft.fftfreq(side), np.fft.fftfreq(side), indexing="ij")
    keep = np.exp(-0.5 * ((fx * long * 2.4) ** 2 + (fy * high * 2.4) ** 2))
    keep[0, 0] = 0
    field = np.fft.ifft2(np.fft.fft2(random.standard_normal((side, side))) * keep).real
    return field / field.std()


def fibres(side, count, long, slant, soft):
    """Single fibres, thin bent strokes mostly along the paper's run: 0 where there is none, 1 on the fibre."""
    large = 3
    wide = side * large
    sheet = Image.new("L", (wide, wide))
    draw = ImageDraw.Draw(sheet)
    for _ in range(count):
        x, y = random.random(2) * wide
        turn = random.normal(0, slant)
        length = random.uniform(*long) * large
        bend = random.normal(0, 0.7) / length
        light = int(random.uniform(70, 255))
        points = []
        for _ in range(12):
            points.append((x, y))
            x += np.cos(turn) * length / 11
            y += np.sin(turn) * length / 11
            turn += bend * length / 11
        for dx in (-wide, 0, wide):
            for dy in (-wide, 0, wide):
                draw.line([(a + dx, b + dy) for a, b in points], fill=light, width=large)
    sheet = sheet.filter(ImageFilter.GaussianBlur(soft * large))
    return np.asarray(sheet.resize((side, side), Image.LANCZOS), float) / 255


def save(name, rgb, alpha=None, **how):
    planes = list(rgb) if alpha is None else [*rgb, np.clip(alpha, 0, 1) * 255]
    side = max(np.shape(plane)[0] for plane in planes if np.ndim(plane))
    planes = [np.broadcast_to(np.asarray(plane, float), (side, side)) for plane in planes]
    picture = np.stack(planes, -1).round().clip(0, 255).astype(np.uint8)
    Image.fromarray(picture).save(OUT / name, method=6, **how)


def steps(alpha, step):
    """In few steps, for a small file."""
    return np.round(alpha / step) * step


# The bare sheets.
SIDE = 1024
# Kraft: short brown fibres along the run, some darker, some straw-coloured, and the cloudiness of an uncoated sheet.
light = 1.5 * cloud(SIDE, 16, 1.6) + 1.6 * cloud(SIDE, 1.3, 1.1) + 1.4 * cloud(SIDE, 5, 3)
light += 2.0 * cloud(SIDE, 120, 80)
light += -40 * fibres(SIDE, 330, (5, 17), 0.7, 0.35) + 17 * fibres(SIDE, 700, (6, 20), 0.5, 0.4)
save("stock-kraft.webp", (185 + light, 137 + 0.96 * light, 88 + 0.82 * light), quality=78)
# White board is coated: closed and even, only a breath of cloudiness.
light = 0.5 * cloud(SIDE, 7, 4) + 0.35 * cloud(SIDE, 1.4, 1.3)
save("stock-white.webp", (251 + light, 250 + light, 247 + light), quality=70)

# What an ink misses of them.
SIDE = 512
# Kraft's fibres stand out of the sheet: an ink closes over most of them and leaves the highest brown.
missed = 0.04 + 0.014 * cloud(SIDE, 11, 1.5) + 0.016 * cloud(SIDE, 1.5, 1.1) + 0.014 * cloud(SIDE, 5, 3.4)
missed += 0.2 * fibres(SIDE, 620, (3, 11), 0.55, 0.4)
save("tooth-kraft.webp", (198, 149, 98), steps(missed, 0.02), quality=10)
# On coated board it lies closed, a little mottled.
missed = 0.017 + 0.008 * cloud(SIDE, 6, 4.5) + 0.007 * cloud(SIDE, 1.5, 1.4)
save("tooth-white.webp", (255, 252, 246), steps(missed, 0.011), quality=10)
