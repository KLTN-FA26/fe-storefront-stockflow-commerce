import type { DesignElement, EditorState } from "../../engine";
import { isLogo } from "../../samples/words-on-design";

/** Characters of a text's content shown in its layer name before it is cut with "…". */
const TEXT_LABEL_CHARS = 24;

const NO_ELEMENTS: readonly DesignElement[] = [];

/** The active surface's elements, bottom first (a stable reference for `useEditorState`). */
export const surfaceElements = (s: EditorState): readonly DesignElement[] =>
  s.document.surfaces[s.activeSurface]?.elements ?? NO_ELEMENTS;

function textLabel(content: string) {
  const line = [...content.replace(/\s+/g, " ").trim()];
  if (line.length === 0) return "Chữ";
  const shown =
    line.length > TEXT_LABEL_CHARS
      ? `${line.slice(0, TEXT_LABEL_CHARS - 1).join("")}…`
      : line.join("");
  return `Chữ: ${shown}`;
}

/** The layer name of a group of texts: the template it came from. */
export const groupLabel = (name: string) => `Nhóm chữ: ${name}`;

/**
 * The layer names of a surface's elements, index for index: "Ảnh" ("Logo" where a sample put it), "Hình: {name}",
 * "Chữ: {content}" (on one line, cut when long) and "Nét vẽ {n}", drawings numbered from the bottom.
 */
export function layerLabels(elements: readonly DesignElement[]): string[] {
  let drawings = 0;
  return elements.map((element) => {
    switch (element.type) {
      case "image":
        return isLogo(element) ? "Logo" : "Ảnh";
      case "shape":
        return `Hình: ${element.name}`;
      case "text":
        return textLabel(element.content);
      case "drawing":
        drawings += 1;
        return `Nét vẽ ${drawings}`;
    }
  });
}
