import { netOf } from "../../surfaces/net";
import {
  printFrames,
  windowPath,
  type FrameRules,
  type FrameWindow,
} from "../../surfaces/print-frames";
import { printedWindows } from "../../surfaces/print-windows";
import type { PrintSurface, SurfaceSet } from "../../surfaces/types";
import type { ProductKind } from "../../template/schema";
import { createPen, type BriefCtx, type BriefStyle, type Pen } from "../brief/pen";
import type { BlankSheet } from "./model";

// How the blank template is drawn, in mm on the page: a first page with the product laid flat and how to use the file,
// then the sheets, which carry nothing but guides.

/** A4 on its side. */
export const BLANK_MAP_MM = { width: 297, height: 210 } as const;

const MARGIN = 14;
/** Where the laid-out product goes on the first page, and the column of words beside it. */
const NET = { x: MARGIN, y: 44, width: 182, height: 152 } as const;
const WORDS = { x: 212, y: 44, width: 71 } as const;
const BODY = 3.1;
const FAINT = 0.55;

const clamp = (value: number, least: number, most: number) =>
  Math.min(most, Math.max(least, value));
const mm = (value: number) => (Math.round(value * 10) / 10).toLocaleString("vi-VN");
const sizeText = ({ widthMm, heightMm }: Pick<BlankSheet, "widthMm" | "heightMm">) =>
  `${mm(widthMm)} × ${mm(heightMm)} mm`;

export type BlankMap = {
  /** What the design is called, or the product. */
  title: string;
  /** The print choice in words; null without one. */
  choice: string | null;
  kind: ProductKind;
  surfaces: SurfaceSet;
  rules: FrameRules | null;
  sheets: readonly BlankSheet[];
  nameOf: (code: string) => string;
};

/** Whether the whole face prints, edge to edge: its outline and its print area are one line. */
const wholeFace = ({ flatBounds: face, areaBounds: area }: PrintSurface) =>
  Math.abs(face.width - area.width) < 0.01 && Math.abs(face.height - area.height) < 0.01;

/** Draws `draw` about its own middle at `(x, y)`, turned by `rad`. */
function turned(ctx: BriefCtx, x: number, y: number, rad: number, draw: () => void) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rad);
  draw();
  ctx.restore();
}

/** A name with its facts under it, centred on the origin: side by side where `room` takes them, else one a line. */
function label(
  pen: Pen,
  name: string,
  facts: readonly string[],
  size: number,
  room: number,
  alpha = 1,
) {
  const line = pen.lines(name, room, size, { bold: true }, 1)[0] ?? name;
  pen.text(0, 0, line, size, { bold: true, align: "center", alpha });
  const small = size * 0.72;
  const together = facts.join(" · ");
  const rows = pen.lines(together, room, small).length > 1 ? facts : [together];
  rows.forEach((row, i) =>
    pen.text(0, size * 1.05 + i * small * 1.3, row, small, {
      align: "center",
      alpha: alpha * 0.8,
    }),
  );
}

/** The words of one stretch of a face, standing in its middle the way the art on it will stand. */
function drawWords(
  ctx: BriefCtx,
  pen: Pen,
  surface: PrintSurface,
  { u0, u1, v0, v1 }: FrameWindow,
  { scale, origin }: { scale: number; origin: [number, number] },
  words: {
    name: string;
    facts: readonly string[];
    alpha: number;
    widthMm: number;
    heightMm: number;
  },
) {
  const at = surface.toFlat((u0 + u1) / 2, (v0 + v1) / 2);
  const wide = words.widthMm * scale;
  const size = clamp(Math.min(wide * 0.13, words.heightMm * scale * 0.2), 1.9, 4.6);
  turned(ctx, origin[0] + at.x * scale, origin[1] + at.y * scale, at.uprightRad, () =>
    label(pen, words.name, words.facts, size, wide * 0.92, words.alpha),
  );
}

/** The faces of a bag or a box, or a cup's wall, as large as the space takes them. */
function drawNet(ctx: BriefCtx, pen: Pen, map: BlankMap, style: BriefStyle) {
  const { surfaces, kind, rules, sheets, nameOf } = map;
  const faces = surfaces.order.flatMap((code) => {
    const surface = surfaces.byCode[code];
    return surface ? [{ code, surface, ...surface.flatBounds }] : [];
  });
  const net = netOf(kind, faces);
  const scale = Math.min(NET.width / net.width, NET.height / net.height);
  const left = NET.x + (NET.width - net.width * scale) / 2;
  const top = NET.y + (NET.height - net.height * scale) / 2;

  for (const { code, x, y, quarters } of net.places) {
    const face = faces.find((one) => one.code === code);
    if (!face) continue;
    const { surface, width, height } = face;
    const windows = printedWindows(surface, rules ? printFrames(rules, surface, kind) : null);
    const pages = sheets.flatMap((sheet, i) =>
      sheet.code === code ? [{ sheet, page: i + 2 }] : [],
    );
    const origin: [number, number] = [(-width / 2) * scale, (-height / 2) * scale];
    const space = { scale, origin };
    turned(ctx, left + x * scale, top + y * scale, (quarters * Math.PI) / 2, () => {
      const alpha = pages.length > 0 ? 1 : 0.4;
      pen.path(surface.productOutline(), origin, scale, { widthMm: 0.3, alpha });
      if (pages.length === 0) {
        const words = { name: nameOf(code), facts: ["không in"], alpha: FAINT };
        drawWords(ctx, pen, surface, windows[0]!, space, {
          ...words,
          widthMm: width,
          heightMm: height,
        });
      }
      pages.forEach(({ sheet, page }, nth) => {
        const window = windows[nth]!;
        if (!wholeFace(surface))
          pen.path(windowPath(surface, window), origin, scale, {
            color: style.guides.area,
            widthMm: 0.3,
          });
        const facts = [sizeText(sheet), `trang ${page}`];
        drawWords(ctx, pen, surface, window, space, { ...sheet, facts, alpha: 1 });
      });
    });
  }
}

/**
 * How to use the file. A cup's page is straight where its wall is not. Canva is told apart: what it makes of a PDF with
 * pages of several sizes is its own, a design of so many pixels is right in any case.
 */
const steps = (kind: ProductKind, dpi: number, fill: string) => [
  "Mở tệp bằng Illustrator, CorelDRAW hoặc Photoshop. Từ trang 2, mỗi trang là một mặt in, đúng cỡ thật. Dùng Canva thì tạo thiết kế mới theo số px ở bảng dưới.",
  `Vẽ kín tới mép trang. Chữ và logo để phía trong nét đứt.${
    kind === "parametric-cup"
      ? " Trang là hình chữ nhật thẳng, trang thiết kế sẽ tự uốn hình theo thân ly."
      : ""
  }`,
  `Ẩn hoặc xóa phần hướng dẫn trên trang, rồi xuất ra ảnh PNG hoặc JPG, ${dpi} DPI.`,
  `Về trang thiết kế, chọn đúng mặt, thêm ảnh vừa xuất rồi bấm “${fill}”.`,
];

/** The first page: the product laid flat with the name, size and page of every face, and how to use the file. */
export function drawBlankMap(ctx: BriefCtx, map: BlankMap, style: BriefStyle, fill: string) {
  const pen = createPen(ctx, 1, style);
  pen.text(MARGIN, 20, "Khuôn trống", 8, { bold: true });
  const wide = BLANK_MAP_MM.width - 2 * MARGIN;
  pen.text(MARGIN, 28, pen.lines(map.title, wide, 4.4, {}, 1)[0] ?? map.title, 4.4);
  if (map.choice) pen.text(MARGIN, 34.5, map.choice, 3.4, { alpha: FAINT });
  drawNet(ctx, pen, map, style);

  let y = WORDS.y + 4;
  pen.text(WORDS.x, y, "Cách dùng", 4.4, { bold: true });
  y += 7.5;
  const dpi = Math.max(...map.sheets.map((sheet) => sheet.dpi));
  steps(map.kind, dpi, fill).forEach((step, i) => {
    pen.text(WORDS.x, y, String(i + 1), BODY, { bold: true });
    y = pen.para(WORDS.x + 6, y, WORDS.width - 6, step, BODY) + 2.4;
  });
  y += 4;
  pen.text(WORDS.x, y, "Các trang", 4.4, { bold: true });
  y += 7;
  map.sheets.forEach((sheet, i) => {
    pen.text(WORDS.x, y, String(i + 2), BODY, { bold: true });
    pen.text(WORDS.x + 6, y, sheet.name, BODY);
    pen.text(WORDS.x + WORDS.width, y, sizeText(sheet), BODY, { align: "right" });
    // As it is typed into a program: no point between the thousands.
    pen.text(WORDS.x + WORDS.width, y + 4, `${sheet.widthPx} × ${sheet.heightPx} px`, BODY * 0.85, {
      align: "right",
      alpha: FAINT,
    });
    y += 9.2;
  });
}

/** A sheet's guides: where words are safe, the seam of a cup, its middle, its name. Nothing of it is to be printed. */
export function drawBlankSheet(ctx: BriefCtx, sheet: BlankSheet, style: BriefStyle) {
  const pen = createPen(ctx, 1, style);
  const { widthMm: w, heightMm: h, safe, seamMm } = sheet;
  const { side } = safe;
  if (side > 0 || safe.top > 0 || safe.bottom > 0) {
    pen.stroke(
      [
        [side, safe.top],
        [w - side, safe.top],
        [w - side, h - safe.bottom],
        [side, h - safe.bottom],
      ],
      { color: style.guides.area, widthMm: 0.2, dash: [2, 1.4], close: true },
    );
  }
  if (seamMm > 0) {
    for (const [from, to] of [
      [0, seamMm],
      [w - seamMm, w],
    ] as const) {
      pen.box(from, 0, to - from, h, { alpha: 0.5 });
      turned(ctx, (from + to) / 2, h / 2, -Math.PI / 2, () =>
        pen.text(
          0,
          0.9,
          sheet.seamMode === "GAP" ? "Khoảng hở, không in" : "Mối dán, không in",
          clamp(seamMm * 0.35, 1.8, 3),
          {
            align: "center",
            alpha: FAINT,
          },
        ),
      );
    }
  }
  const tick = clamp(Math.min(w, h) * 0.04, 1.5, 4);
  for (const line of [
    [
      [w / 2, 0],
      [w / 2, tick],
    ],
    [
      [w / 2, h - tick],
      [w / 2, h],
    ],
    [
      [seamMm, h / 2],
      [seamMm + tick, h / 2],
    ],
    [
      [w - seamMm - tick, h / 2],
      [w - seamMm, h / 2],
    ],
  ] as [number, number][][])
    pen.stroke(line, { color: style.guides.product, widthMm: 0.2 });

  const size = clamp(Math.min(w - 2 * side, h * 1.6) * 0.075, 2.6, 9);
  const small = Math.max(size * 0.38, 1.9);
  const room = Math.min((w - 2 * side) * 0.84, 110);
  const note = pen.lines(
    "Hướng dẫn: vẽ kín tới mép trang, chữ và logo để trong nét đứt. Xóa phần chữ và nét này trước khi xuất ảnh.",
    room,
    small,
  );
  const tall = size * 1.4 + small * 1.7 + note.length * small * 1.4;
  let y = h / 2 - tall / 2 + size;
  pen.text(w / 2, y, sheet.name, size, { bold: true, align: "center", alpha: FAINT });
  y += small * 1.7;
  pen.text(w / 2, y, sizeText(sheet), small * 1.15, { align: "center", alpha: FAINT });
  y += small * 1.9;
  for (const line of note) {
    pen.text(w / 2, y, line, small, { align: "center", alpha: FAINT });
    y += small * 1.4;
  }
}
