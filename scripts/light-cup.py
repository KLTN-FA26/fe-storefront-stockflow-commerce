"""The blank cup as it looks in the rooms of the home page: public/landing/cut/c2-cup-lit.webp.

The cup was photographed in a studio's white light (c1-cup-front.webp). The lamps of the rooms leave LIGHT of each colour
(ROOM_LIGHT in home/journey/cup-photo.ts: change both). The edge of the cut-out and the soft shadow at its foot stay.

    python scripts/light-cup.py
"""

from pathlib import Path

import numpy as np
from PIL import Image

CUT = Path(__file__).resolve().parent.parent / "public" / "landing" / "cut"
SIZE = (1200, 1500)
LIGHT = (0.975, 0.957, 0.928)

cup = np.asarray(Image.open(CUT / "c1-cup-front.webp").convert("RGBA"), np.float32) / 255
# Made smaller with its colours weighted by how much of them is there, or the edge would take on what lies outside it.
cup[..., :3] *= cup[..., 3:]
small = np.dstack(
    [np.asarray(Image.fromarray(cup[..., i]).resize(SIZE, Image.Resampling.LANCZOS)) for i in range(4)]
).clip(0, 1)
alpha = small[..., 3:]
colour = np.where(alpha > 0, small[..., :3] / np.maximum(alpha, 1e-4), 0).clip(0, 1) * LIGHT
lit = Image.fromarray((np.dstack([colour, alpha]) * 255 + 0.5).astype(np.uint8), "RGBA")
lit.save(CUT / "c2-cup-lit.webp", quality=92, method=6, alpha_quality=100)
