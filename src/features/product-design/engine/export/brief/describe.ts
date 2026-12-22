import type { DesignElement, SurfaceContent } from "../../document/schema";
import type { FontRegistry } from "../../render/fonts";
import { mm } from "./facts";

// What the design brief says of each printed element and of a print area's background.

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
      return {
        kind: "Ảnh / logo",
        content: `Ảnh khách tải lên (tệp gốc trong gói)${tone}`,
        colors: el.tone === "continuous" ? [] : [...(el.inks ?? [])],
      };
    }
    case "drawing":
      return {
        kind: "Nét vẽ tay",
        content: `${el.strokes.length} nét`,
        colors: el.strokes.flatMap((s) => (s.mode === "draw" ? [s.color] : [])),
      };
    case "text": {
      const style = [el.bold ? "đậm" : "", el.italic ? "nghiêng" : ""].filter(Boolean).join(", ");
      const label = fonts[el.fontCode]?.label ?? el.fontCode;
      return {
        kind: "Chữ",
        content: `“${el.content.replace(/\s+/g, " ").trim()}”`,
        colors: el.outline ? [el.color, el.outline.color] : [el.color],
        font: `${label}${style ? `, ${style}` : ""}, ${mm(el.sizePt)} pt`,
      };
    }
  }
}

export function backgroundOf(content: SurfaceContent | undefined): string {
  const background = content?.background;
  if (!background || background.kind === "none") return "Không có nền (để màu vật liệu)";
  if (background.kind === "color") return `Màu trơn ${background.color} phủ toàn vùng in`;
  return `Họa tiết ${background.patternId}, màu ${background.colors.join(" và ")}`;
}
