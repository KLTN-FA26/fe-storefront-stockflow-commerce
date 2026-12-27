import type { Hex, TextElement } from "../engine/document/schema";
import type { ElementSizer } from "../engine/geometry/element";
import { boundsOf } from "../engine/geometry/polygon";
import type { PointMm } from "../engine/geometry/types";
import type { TextTemplate, TextTemplatePart } from "../schemas-text-template";

/** A text of a template as it is drawn: a document text, and where its middle is from the template's own origin. */
export type TemplateText = { text: TextElement; at: PointMm };

const round = (value: number, step: number) => Math.round(value / step) / (1 / step);

/** What of a text template is drawn; a sample has a copy of its own, without the library's group. */
export type LaidTemplate = Pick<TextTemplate, "name" | "parts">;

/** What a text of a template needs to become an element; `placement` is for the caller. */
function textOf(
  { name }: LaidTemplate,
  part: TextTemplatePart,
  colors: readonly Hex[],
  factor: number,
  id: string,
): TextElement | null {
  const color = colors[part.slot];
  const outlined = part.outline && colors[part.outline.slot];
  if (!color) return null;
  return {
    id,
    type: "text",
    name,
    hidden: false,
    locked: false,
    opacity: 1,
    placement: { u: 0, v: 0, rotationDeg: 0, scale: 1 },
    content: part.content,
    fontCode: part.fontCode,
    sizePt: round(part.sizePt * factor, 0.1),
    color,
    align: part.align,
    bold: part.bold,
    italic: part.italic,
    letterSpacingEm: part.letterSpacingEm,
    lineHeight: part.lineHeight,
    ...(part.outline && outlined
      ? { outline: { color: outlined, widthMm: round(part.outline.widthMm * factor, 0.01) } }
      : {}),
  };
}

/** The texts of `template` in `colors`, `factor` times its own size, and the box they fill, both from its origin. */
export function layTemplate(
  template: LaidTemplate,
  colors: readonly Hex[],
  factor: number,
  sizer: ElementSizer,
  newId: () => string,
) {
  const texts = template.parts.flatMap((part): TemplateText[] => {
    const text = textOf(template, part, colors, factor, newId());
    if (!text) return [];
    const side = { left: 1, center: 0, right: -1 }[part.align];
    const x = part.xMm * factor + (side * sizer(text).width) / 2;
    return [{ text, at: { x, y: part.yMm * factor } }];
  });
  const box = boundsOf(
    texts.flatMap(({ text, at }) => {
      const { x, y, width, height } = sizer(text);
      return [
        { x: at.x + x, y: at.y + y },
        { x: at.x + x + width, y: at.y + y + height },
      ];
    }),
  );
  return { texts, box };
}
