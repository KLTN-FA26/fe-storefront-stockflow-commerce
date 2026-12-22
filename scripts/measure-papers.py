"""Draws the journey's two papers from the PDFs the system made and measures what is marked on them.

    python scripts/measure-papers.py <folder with quote.pdf and contract.pdf>

It writes the pages (public/landing/docs) and, next to papers.tsx, papers.measured.json: where each marked line stands on
the very page drawn, in points. A mark is placed from that file alone, so a page drawn anew takes its marks with it.
Needs PyMuPDF and Pillow on the machine that runs it; the site itself needs neither.
"""

import json
import pathlib
import sys

import fitz
from PIL import Image, ImageFilter

ROOT = pathlib.Path(__file__).resolve().parent.parent
DOCS = ROOT / "public/landing/docs"
OUT = ROOT / "src/components/storefront/home/journey/papers.measured.json"
SIZE = (1240, 1754)
#: The page out of focus: small, because nothing on it is sharp.
SOFT = (620, 877)

folder = pathlib.Path(sys.argv[1])


def draw(page, name):
    zoom = SIZE[0] * 2 / page.rect.width
    pixels = page.get_pixmap(matrix=fitz.Matrix(zoom, zoom))
    image = Image.frombytes("RGB", (pixels.width, pixels.height), pixels.samples).resize(SIZE, Image.LANCZOS)
    image.save(DOCS / f"{name}.webp", quality=90, method=6)
    soft = image.filter(ImageFilter.GaussianBlur(5.2)).resize(SOFT, Image.LANCZOS)
    soft.save(DOCS / f"{name}-soft.webp", quality=82, method=6)


def box(rect):
    return [round(rect.x0, 1), round(rect.y0, 1), round(rect.width, 1), round(rect.height, 1)]


def lines(page):
    for block in page.get_text("dict")["blocks"]:
        for line in block.get("lines", []):
            yield " ".join("".join(span["text"] for span in line["spans"]).split()), fitz.Rect(line["bbox"])


def line(page, text):
    found = [rect for said, rect in lines(page) if said == text]
    if len(found) != 1:
        raise SystemExit(f"{text!r} stands {len(found)} times on the page")
    return found[0]


quote = fitz.open(folder / "quote.pdf")[0]
contract = fitz.open(folder / "contract.pdf")
signed = contract[len(contract) - 1]
draw(quote, "quote")
draw(signed, "contract-signed")

label = line(quote, "Tổng cộng thanh toán")
total = [rect for text, rect in lines(quote) if abs(rect.y0 - label.y0) < 1 and rect.x0 > label.x1][0]
rows = [rect for text, rect in lines(quote) if text in ("1", "2") and rect.x0 < 75]
stamps = []
for said in ("ĐÃ KÝ BẰNG OTP", "ĐÃ KÝ"):  # the buyer signs first, the seller after
    text = line(signed, said)
    frame = next(d["rect"] for d in signed.get_drawings() if d["rect"].width > 100 and d["rect"].contains(text))
    inside = [rect for _, rect in lines(signed) if frame.contains(rect)]
    stamps.append({"box": box(frame), "lines": [box(rect) for rect in inside]})

OUT.write_text(
    json.dumps(
        {
            "page": [round(quote.rect.width, 2), round(quote.rect.height, 2)],
            "quote": {
                "firstItem": [round(rows[0].y0, 1), round(rows[1].y0, 1)],
                "total": {"label": box(label), "figure": box(total)},
            },
            "signed": {
                "sides": [box(line(signed, "ĐẠI DIỆN BÊN A")), box(line(signed, "ĐẠI DIỆN BÊN B"))],
                "stamps": stamps,
            },
        },
        indent=2,
    )
    + "\n",
    encoding="utf8",
    newline="\n",
)
