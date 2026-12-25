"""Lets the ground be seen through a photograph of clear plastic, in place of the grey it was taken before.

    python scripts/clear-plastic.py <photograph.webp> <out.webp>

The photograph is cut out but as good as opaque: its wall holds the light of the studio. What is as bright as that light
lets everything through; darker, it is a line in the plastic and keeps part of the ground back; brighter, it is a shine
on it and lies over the ground. Made this way: public/landing/A1-3.webp, from the photograph that stood there before.
"""

import sys

import numpy as np
from PIL import Image, ImageFilter

STUDIO = 0.74  # how bright the grey behind the cup is where the wall shows it
VEIL = 0.06  # what the wall throws back of any light
SHINE = 1.6

source, target = sys.argv[1:3]
photo = Image.open(source).convert("RGBA")
cover = np.asarray(photo.getchannel("A")).astype(np.float32) / 255
# The film's grain would be a grain in the cover, which nobody sees and every visitor would load.
light = np.asarray(photo.convert("RGB").convert("L").filter(ImageFilter.MedianFilter(3))).astype(np.float32) / 255
through = np.clip(light / STUDIO, 0, 1)
shine = np.clip((light - STUDIO) * SHINE, 0, 1) + VEIL * through
alpha = np.maximum(1 - through * (1 - VEIL), shine)
grey = np.clip(shine / np.maximum(alpha, 1e-3), 0, 1)
clear = np.round(np.stack([grey, grey, grey, alpha * cover], axis=-1) * 255).astype(np.uint8)
clear[clear[..., 3] < 2] = 0
Image.fromarray(clear, "RGBA").save(target, quality=80, alpha_quality=80, method=6)
