"""Draws the two papers of the home page's film and measures what the page lays over them.

    python scripts/measure-papers.py <folder with Tinos-Regular/Bold/Italic.ttf>

The pages follow the back office's own document code (QuoteDocument, SalesContractDocument, BusinessDocument): its face,
margins, column widths, colours and words. The quote is a sample form: nobody's name, no price, no total. Both are drawn
as ink on the very sheet photographed on the desk, so the page shows one plain picture of each:

    public/landing/docs/quote.webp            the quote, its buyer's line left open for the visitor's name
    public/landing/docs/contract-signed.webp  the contract's last page with both signatures
    public/landing/docs/unsigned-*.webp       the bare paper under each signature

papers.measured.json, next to papers.tsx, says where on the page they stand, in points. Needs PyMuPDF, numpy and Pillow on the
machine that runs it; the site itself needs none of them.
"""

import json
import pathlib
import sys

import numpy
import pymupdf
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
DOCS = ROOT / "public/landing/docs"
DESK = ROOT / "public/landing/plates/p8-desk-sheet.webp"
OUT = ROOT / "src/components/storefront/home/journey/papers.measured.json"
FONTS = pathlib.Path(sys.argv[1])

W, H = 595.28, 841.89
LEFT, RIGHT = 56.7, W - 42.5
#: The blank sheet on the desk's photograph (PRINT_ZONES.sheet), and how large it is drawn.
SHEET = (0.3136, 0.0565, 0.37, 0.8918)
SIZE = (1720, 2333)

GREEN = (0.114, 0.427, 0.302)
BLACK = (0.06, 0.055, 0.05)
MUTED = (0.33, 0.33, 0.32)
HEAD = (0.875, 0.925, 0.905)

FACE = {
    "": pymupdf.Font(fontfile=str(FONTS / "Tinos-Regular.ttf")),
    "b": pymupdf.Font(fontfile=str(FONTS / "Tinos-Bold.ttf")),
    "i": pymupdf.Font(fontfile=str(FONTS / "Tinos-Italic.ttf")),
}


class Page:
    def __init__(self):
        self.page = pymupdf.open().new_page(width=W, height=H)
        self.doc = self.page.parent

    def wide(self, text, size, face=""):
        return FACE[face].text_length(text, fontsize=size)

    def put(self, x, y, text, size=11.5, face="", colour=BLACK, align="left"):
        width = self.wide(text, size, face)
        x -= {"left": 0, "centre": width / 2, "right": width}[align]
        pen = pymupdf.TextWriter(self.page.rect, color=colour)
        pen.append((x, y), text, font=FACE[face], fontsize=size)
        pen.write_text(self.page)
        return x + width

    def lines(self, text, size, room, face="", first=0):
        out, line, left = [], "", room - first
        for word in text.split(" "):
            longer = f"{line} {word}".strip()
            if line and self.wide(longer, size, face) > left:
                out.append(line)
                line, left = word, room
            else:
                line = longer
        return [*out, line]

    def paragraph(self, y, text, size=11.5, first=0, indent=0, marker=None, leading=1.25, justify=True):
        """Returns the baseline a next line would have."""
        room = RIGHT - LEFT - indent
        rows = self.lines(text, size, room, first=first)
        if marker:
            self.put(LEFT, y, marker, size)
        for index, row in enumerate(rows):
            x = LEFT + indent + (first if index == 0 else 0)
            words = row.split(" ")
            spare = RIGHT - x - self.wide(row, size)
            gap = spare / (len(words) - 1) if justify and index < len(rows) - 1 and len(words) > 1 else 0
            for word in words:
                x = self.put(x, y, word, size) + self.wide(" ", size) + gap
            y += size * leading
        return y

    def rule(self, x0, y0, x1, y1, width=0.5, colour=BLACK):
        self.page.draw_line((x0, y0), (x1, y1), color=colour, width=width)

    def ink(self):
        """The page as the share of light its ink lets through, on the whole photographed sheet."""
        across = SIZE[1] * W / H
        zoom = across * 2 / W
        pixels = self.page.get_pixmap(matrix=pymupdf.Matrix(zoom, zoom))
        image = Image.frombytes("RGB", (pixels.width, pixels.height), pixels.samples)
        whole = Image.new("RGB", SIZE, "white")
        whole.paste(image.resize((round(across), SIZE[1]), Image.LANCZOS), (round((SIZE[0] - across) / 2), 0))
        return numpy.asarray(whole, dtype=numpy.float32) / 255


def quote():
    p = Page()
    logo = Image.open(ROOT / "public/logo.png").convert("RGBA")
    logo = logo.crop(logo.getbbox())
    tall = 36
    p.page.insert_image(
        pymupdf.Rect(LEFT, 48, LEFT + tall * logo.width / logo.height, 48 + tall), pixmap=pixmap(logo.resize((420, round(420 * logo.height / logo.width)), Image.LANCZOS))
    )
    p.put(115, 58.5, "CÔNG TY TNHH STOCKFLOWCOMMERCE", 14, "b", GREEN)
    p.put(115, 72, "Địa chỉ: Số 268 Đường số 7, Phường Tân Tạo, Thành phố Hồ Chí Minh", 10.5)
    p.put(115, 85.2, "MST: 0312345678 | ĐT: (028) 3765 0000", 10.5)
    p.rule(LEFT, 96.5, RIGHT, 96.5, 1.2, GREEN)

    x = p.put(LEFT, 121.5, "Số: ", 11.5)
    p.put(x, 121.5, "..............................", 11.5)
    p.put(RIGHT, 121.5, "Thành phố Hồ Chí Minh, ngày ...... tháng ...... năm 2026", 11.5, "i", align="right")
    p.put(W / 2 + 7, 153, "BÁO GIÁ MẪU", 18, "b", GREEN, "centre")
    p.put(W / 2 + 7, 169, "(V/v cung cấp sản phẩm in theo thiết kế của khách hàng)", 11.5, "i", align="centre")
    buyer = 193
    named = p.put(LEFT, buyer, "Kính gửi: ", 12.5, "b")
    y = p.paragraph(
        212, "CÔNG TY TNHH STOCKFLOWCOMMERCE xin trân trọng gửi đến Quý Công ty bảng báo giá với chi tiết như sau:", first=20
    )

    # ---- the goods, in the columns of SalesDocumentLines.goodsColumns
    weights = [30, 84, 138, 40, 50, 54, 74, 44]
    edges = [LEFT]
    for weight in weights:
        edges.append(edges[-1] + (RIGHT - LEFT) * weight / sum(weights))
    top = y - 6
    head = 31
    p.page.draw_rect(pymupdf.Rect(LEFT, top, RIGHT, top + head), color=None, fill=HEAD)
    titles = ["STT", "Mã hàng", "Tên hàng, quy cách", "ĐVT", "Số lượng", "Đơn giá|(VNĐ)", "Thành tiền|(VNĐ)", "Thuế|GTGT"]
    for index, title in enumerate(titles):
        rows = title.split("|")
        for row, text in enumerate(rows):
            line = top + head / 2 + 3.6 + (row - (len(rows) - 1) / 2) * 12.2
            p.put((edges[index] + edges[index + 1]) / 2, line, text, 10.4, "b", align="centre")
    p.rule(LEFT, top, RIGHT, top)
    goods = [
        ("LY12-GT-01", "Ly giấy trắng 12oz", ["Đóng gói: 20 thùng x 1.000 cái/thùng", "Quy cách in: In offset 4 màu"], "Thùng", "20"),
        ("LY16-PET-02", "Ly nhựa PET 16oz", ["Đóng gói: 10 thùng x 1.000 cái/thùng", "Quy cách in: In lụa 2 màu"], "Thùng", "10"),
        ("TUI-KN-03", "Túi kraft nâu có quai", ["Đóng gói: 25 thùng x 200 cái/thùng", "Quy cách in: In flexo 2 màu"], "Thùng", "25"),
        ("", "Phí khuôn, bản in", [], "Khoản", "1"),
    ]
    y = top + head
    first = []
    for number, (code, name, details, unit, count) in enumerate(goods, 1):
        first.append(y)
        p.rule(LEFT, y, RIGHT, y)
        line = y + 12.6
        p.put((edges[0] + edges[1]) / 2, line, str(number), 10.5, align="centre")
        p.put(edges[1] + 3.5, line, code, 10.5)
        p.put((edges[3] + edges[4]) / 2, line, unit, 10.5, align="centre")
        p.put(edges[5] - 3.5, line, count, 10.5, align="right")
        p.put(edges[2] + 3.5, line, name, 10.5, "b")
        for detail in details:
            for row in p.lines(detail, 9.5, edges[3] - edges[2] - 7):
                line += 12
                p.put(edges[2] + 3.5, line, row, 9.5, colour=MUTED)
        y = line + 6.4
    goods_end = y
    p.rule(LEFT, y, RIGHT, y)
    for label, bold in (("Cộng tiền hàng", ""), ("Các khoản phí", ""), ("Tiền thuế GTGT", ""), ("Tổng cộng thanh toán", "b")):
        p.put(edges[6] - 3.5, y + 12.9, label, 10.5, bold, align="right")
        y += 19.1
        p.rule(LEFT, y, RIGHT, y)
    for index, edge in enumerate(edges):
        p.rule(edge, top, edge, y if index in (0, 6, 7, 8) else goods_end)

    p.put(LEFT, y + 24, "ĐIỀU KHOẢN THƯƠNG MẠI", 11.5, "b", GREEN)
    terms = y + 10
    y += 41
    for number, text in enumerate(
        [
            "Giá: đơn giá tính theo thùng, kèm giá tính ra mỗi cái, chưa gồm thuế GTGT; thuế suất của từng dòng ghi trong bảng trên. Hàng đặt theo thùng nguyên.",
            "Đơn giá đã gồm vận chuyển đến địa điểm giao hàng, theo lịch và số đợt giao trong báo giá này.",
            "Hiệu lực báo giá: 14 ngày kể từ ngày lập.",
            "Thanh toán: chuyển khoản theo tiến độ ghi trong hợp đồng mua bán.",
            "Màu sắc: theo mẫu in được Quý Công ty duyệt trước khi sản xuất hàng loạt.",
            "Báo giá không phải hợp đồng; hợp đồng chỉ giao kết khi hai Bên ký Hợp đồng mua bán.",
        ],
        1,
    ):
        y = p.paragraph(y, text, marker=f"{number}.", indent=20) + 2
    terms_end = y - 12
    footer(p, "Báo giá mẫu", "CÔNG TY TNHH STOCKFLOWCOMMERCE", "Trang 1/2")
    return p, {
        "buyer": [round(named, 1), buyer, 12.5, round(RIGHT - named, 1)],
        "goods": [round(top, 1), round(goods_end, 1)],
        "terms": [round(terms, 1), round(terms_end, 1)],
    }


def contract():
    p = Page()
    left = 85
    hang = 116

    def clause(y, number, text, last=False):
        rows = p.lines(text, 13, RIGHT - hang)
        p.put(left, y, number, 13)
        for index, row in enumerate(rows):
            words = row.split(" ")
            spare = RIGHT - hang - p.wide(row, 13)
            gap = spare / (len(words) - 1) if index < len(rows) - 1 else 0
            x = hang
            for word in words:
                x = p.put(x, y, word, 13) + p.wide(" ", 13) + gap
            y += 16.25
        return y + 3

    y = clause(73, "", "nước có thẩm quyền. Bên không thực hiện được nghĩa vụ do sự kiện bất khả kháng không phải chịu trách nhiệm trong thời gian sự kiện đó diễn ra.")
    y = clause(y, "10.2.", "Bên gặp sự kiện bất khả kháng phải thông báo bằng văn bản cho bên kia trong thời hạn 07 ngày kể từ ngày sự kiện xảy ra và áp dụng các biện pháp hợp lý để hạn chế thiệt hại.")
    p.put(left, y + 6, "ĐIỀU 11. GIẢI QUYẾT TRANH CHẤP", 13, "b")
    y = clause(y + 25.5, "11.1.", "Mọi tranh chấp phát sinh từ Hợp đồng này trước hết được hai Bên giải quyết bằng thương lượng, trên tinh thần hợp tác và tôn trọng lợi ích của nhau.")
    y = clause(y, "11.2.", "Trường hợp thương lượng không thành trong thời hạn 30 ngày kể từ ngày một Bên thông báo bằng văn bản về tranh chấp, tranh chấp được đưa ra Tòa án nhân dân có thẩm quyền để giải quyết theo quy định của pháp luật Việt Nam.")
    p.put(left, y + 6, "ĐIỀU 12. HIỆU LỰC HỢP ĐỒNG", 13, "b")
    y = clause(y + 25.5, "12.1.", "Hợp đồng này có hiệu lực kể từ ngày hai Bên ký.")
    y = clause(y, "12.2.", "Mọi sửa đổi, bổ sung Hợp đồng phải được lập thành Phụ lục có chữ ký của đại diện hai Bên; Phụ lục là phần không thể tách rời của Hợp đồng.")
    y = clause(y, "12.3.", "Hợp đồng chấm dứt khi hai Bên đã hoàn thành các nghĩa vụ theo Hợp đồng. Khi thanh lý Hợp đồng, hai Bên đối chiếu số lượng hàng đã giao và số tiền đã thanh toán.")
    y = clause(y, "12.4.", "Hợp đồng được lập thành 02 bản có giá trị pháp lý như nhau, mỗi Bên giữ 01 bản.")
    y = clause(y, "12.5.", "Hai Bên đồng ý giao kết và ký Hợp đồng này bằng phương tiện điện tử; chữ ký điện tử của mỗi Bên có giá trị như chữ ký trên văn bản giấy theo thỏa thuận này (Điều 35, Điều 36 Luật Giao dịch điện tử 2023).")

    p.put((left + RIGHT) / 2, y + 9, "(Hợp đồng mẫu)", 12, "i", align="centre")
    y += 30
    sides = ((202, "ĐẠI DIỆN BÊN A", "GIÁM ĐỐC"), (436, "ĐẠI DIỆN BÊN B", "TỔNG GIÁM ĐỐC"))
    for middle, side, title in sides:
        p.put(middle, y, side, 13, "b", align="centre")
        p.put(middle, y + 16.5, title, 13, "b", align="centre")
    heads = y - 12
    bare = p.ink()
    y += 46
    stamps = []
    for middle, said, lines in (
        (436, "ĐÃ KÝ BẰNG OTP", (("Ký bởi: ", "Nguyễn Văn A"), ("Ký ngày: ", "27/11/2026 09:15"), ("Mã gửi tới: ", "n•••@congty.example"))),
        (202, "ĐÃ KÝ", (("Ký bởi: ", "Trần Quốc An"), ("Ký ngày: ", "27/11/2026 15:42"))),
    ):
        x = middle - 88
        box = pymupdf.Rect(x, y, x + 176, y + 66)
        p.page.draw_rect(box, color=GREEN, width=1.2, radius=0.06)
        p.page.draw_circle((x + 11, y + 12.2), 5.6, color=GREEN, width=1)
        p.page.draw_polyline([(x + 8.4, y + 12.4), (x + 10.4, y + 14.4), (x + 13.8, y + 10)], color=GREEN, width=1.1)
        p.put(x + 21, y + 16, said, 11.5, "b", GREEN)
        p.rule(x + 5.5, y + 21, x + 170.5, y + 21, 0.6, GREEN)
        for index, (label, value) in enumerate(lines):
            line = y + 33 + index * 13
            at = p.put(x + 5.5, line, label, 10, colour=(0.2, 0.2, 0.19))
            p.put(at, line, value, 10, "b")
        stamps.append([round(v, 1) for v in (x - 3, y - 3, 182, 72)])
    footer(p, "Hợp đồng mẫu", "", "Trang 5/5", left)
    return p, bare, {"heads": round(heads, 1), "stamps": stamps}


def footer(p, at_left, centre, at_right, left=LEFT):
    p.rule(left, 810.5, RIGHT, 810.5, 0.5, (0.45, 0.45, 0.45))
    p.put(left, 821, at_left, 9.2, colour=MUTED)
    p.put((left + RIGHT) / 2, 821, centre, 9.2, colour=MUTED, align="centre")
    p.put(RIGHT, 821, at_right, 9.2, colour=MUTED, align="right")


def pixmap(image):
    return pymupdf.Pixmap(pymupdf.csRGB, image.width, image.height, image.tobytes(), True)


def paper():
    """The photographed sheet, drawn as large as the pages."""
    desk = Image.open(DESK).convert("RGB")
    x, y, across, down = SHEET
    # A little inside its cut, which leans on the photograph: laid over another page its edge has to be its own.
    box = (x * desk.width + 6, y * desk.height + 5, (x + across) * desk.width - 7, (y + down) * desk.height - 5)
    return numpy.asarray(desk.resize(SIZE, Image.BICUBIC, box=box), dtype=numpy.float32)


def save(sheet, ink, name, quality=84):
    image = Image.fromarray(numpy.clip(sheet * ink, 0, 255).astype(numpy.uint8))
    image.save(DOCS / f"{name}.webp", quality=quality, method=6)
    return image


sheet = paper()
quoted, where = quote()
save(sheet, quoted.ink(), "quote")
signed, bare, blocks = contract()
save(sheet, signed.ink(), "contract-signed")
unsigned = Image.fromarray(numpy.clip(sheet * bare, 0, 255).astype(numpy.uint8))
scale = SIZE[1] / H
margin = (SIZE[0] - W * scale) / 2
for index, (x, y, width, height) in enumerate(blocks["stamps"]):
    crop = [round(margin + x * scale), round(y * scale), round(margin + (x + width) * scale), round((y + height) * scale)]
    unsigned.crop(crop).save(DOCS / f"unsigned-{index}.webp", quality=84, method=6)

OUT.write_text(
    json.dumps({"page": [W, H], "picture": SIZE, "quote": where, "signed": blocks}, indent=2) + "\n",
    encoding="utf8",
    newline="\n",
)
