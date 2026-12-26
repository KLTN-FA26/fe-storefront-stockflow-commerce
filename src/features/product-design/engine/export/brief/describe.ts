import type { BaseShape } from "../../artwork/base-shape";
import type { DesignElement, DesignLibrary, SurfaceContent } from "../../document/schema";
import type { FontRegistry } from "../../render/fonts";
import { mm } from "./facts";

// What the design brief says of each printed element and of a print area's background.

/** The bases of a library shape, as the studio's menu and the brief call them. */
export const BASE_SHAPE_LABELS: Record<BaseShape, string> = {
  circle: "Tròn",
  ellipse: "Bầu dục",
  square: "Vuông",
  rounded: "Vuông bo góc",
  hexagon: "Lục giác",
  seal: "Nhãn răng cưa",
};

export function describe(el: DesignElement, fonts: FontRegistry) {
  switch (el.type) {
    case "image": {
      // The inks of a flat image are its printed colours (filled in from the server's reading, or ticked by the
      // customer); a photo prints in process colours, none of its own. Unsure says nothing more.
      const tone =
        el.tone === "flat"
          ? " · màu đặc"
          : el.tone === "continuous"
            ? " · ảnh chụp / chuyển màu"
            : "";
      // What the design prints from, and so the file in the package, is the picture made of it.
      const file = el.oneInk
        ? "Ảnh khách tải lên, đã chuyển sang 1 màu (tệp 1 màu trong gói)"
        : "Ảnh khách tải lên (tệp gốc trong gói)";
      return {
        kind: "Ảnh / logo",
        content: `${file}${tone}`,
        colors: el.tone === "continuous" ? [] : [...(el.inks ?? [])],
      };
    }
    case "drawing":
      return {
        kind: "Nét vẽ tay",
        content: `${el.strokes.length} nét`,
        colors: el.strokes.flatMap((s) => (s.mode === "draw" ? [s.color] : [])),
      };
    case "shape": {
      const { base, name, colors } = el;
      return {
        kind: "Hình",
        content: `“${name}”${base ? `, có miếng lót hình ${BASE_SHAPE_LABELS[base.shape].toLocaleLowerCase("vi")}` : ""}`,
        colors: base ? [...colors, base.color] : [...colors],
      };
    }
    case "text": {
      const style = [el.bold ? "đậm" : "", el.italic ? "nghiêng" : ""].filter(Boolean).join(", ");
      const label = fonts[el.fontCode]?.label ?? el.fontCode;
      return {
        kind: "Chữ",
        content: `${el.groupId === undefined ? "" : `${el.name}: `}“${el.content.replace(/\s+/g, " ").trim()}”`,
        colors: el.outline ? [el.color, el.outline.color] : [el.color],
        font: `${label}${style ? `, ${style}` : ""}, ${mm(el.sizePt)} pt`,
      };
    }
  }
}

/** "A", "A và B", "A, B và C". */
const listed = new Intl.ListFormat("vi");

export function backgroundOf(
  content: SurfaceContent | undefined,
  library: DesignLibrary = {},
): string {
  const background = content?.background;
  if (!background || background.kind === "none") return "Không có nền (để màu vật liệu)";
  if (background.kind === "color") return `Màu trơn ${background.color} phủ toàn vùng in`;
  const { drawing, colors, scale, rotationDeg } = background;
  const name = library[drawing]?.name;
  const turned = rotationDeg === 0 ? "" : `, xoay ${mm(rotationDeg)}°`;
  return `Họa tiết${name ? ` “${name}”` : ""}, ô ${mm(scale)} mm${turned}, màu ${listed.format(colors)}`;
}
