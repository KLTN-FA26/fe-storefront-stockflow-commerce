import type { DesignElement } from "../engine/document/schema";
import { createSizer } from "../engine/geometry/element";
import type { PointMm } from "../engine/geometry/types";
import { bentOn, leastPt, MOST_PT, shapeOf, upright, type Hand, type Spot } from "./hand";
import { coloursOf } from "./palettes";
import { layTemplate } from "./template-texts";
import type { WordsAsked } from "./words";

/** What the sample says besides the name, ready to be put on a face as wide as it turns out to be. */
export type Saying = {
  size: NonNullable<WordsAsked["say"]>;
  put(widthMm: number, below: (offset: PointMm) => Spot): DesignElement[];
};

/** Null when the sample says nothing more, or in a font this product may not be set in. */
export function sayingOf(hand: Hand): Saying | null {
  const { sample, palette, surface, setting } = hand;
  const { say } = sample;
  if (!say) return null;
  if ("art" in say) {
    const { art, isSmall } = say;
    return {
      size: { ratio: art.ratio, isSmall },
      put: (widthMm, below) => shapeOf(hand, art, widthMm, below({ x: 0, y: 0 })),
    };
  }
  const { text, inks } = say;
  if (!text.parts.every(({ fontCode }) => setting.fontCodes.includes(fontCode))) return null;
  const { fonts, measure, newId } = setting;
  const sizer = createSizer(fonts, measure);
  const colours = coloursOf(inks, palette);
  const own = layTemplate(text, colours, 1, sizer, () => "").box;
  const leastLine = setting.option?.minLineMm ?? 0;
  const least = text.parts.map(({ sizePt, outline }) =>
    Math.max(leastPt(setting) / sizePt, outline ? leastLine / outline.widthMm : 0),
  );
  const largest = Math.max(...text.parts.map(({ sizePt }) => sizePt));
  return {
    size: {
      ratio: own.height / own.width,
      isSmall: false,
      leastMm: own.width * Math.max(...least),
      mostMm: (own.width * MOST_PT) / largest,
    },
    put(widthMm, below) {
      const { texts, box } = layTemplate(text, colours, widthMm / own.width, sizer, newId);
      const together = texts.length > 1 ? { groupId: newId() } : {};
      return texts.map(({ text: part, at }) => ({
        ...part,
        ...bentOn(surface),
        ...together,
        placement: upright(
          below({ x: at.x - box.x - box.width / 2, y: at.y - box.y - box.height / 2 }),
        ),
      }));
    },
  };
}
