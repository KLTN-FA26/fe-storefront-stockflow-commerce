"use client";

import { useMemo } from "react";

import { BARE, layoutText, letteringInInk, TEXT_RENDERING, type Hex } from "../../engine";
import { layTemplate } from "../../samples/template-texts";
import type { TextTemplate } from "../../schemas-text-template";
import { THUMB_PAPER } from "./artwork-thumb";
import { useDesignOneInk, useStudio } from "./studio-context";

/** Room around the texts, as a share of their box: letters reach past it (a script's tails, an outline). */
const MARGIN = 0.08;
/** Drawing units a mm: the letters stay well above the smallest font size a browser may be set to. */
const PER_MM = 10;

/**
 * A text template in the colours it would take on the design, set by the studio's own layout. Decorative: the control
 * around it carries the name. Drawn once its fonts are there: before, every line would be measured in another font.
 */
export function TextTemplateThumb({
  item,
  colors,
  ground,
}: {
  item: TextTemplate;
  colors: readonly Hex[];
  ground?: Hex | undefined;
}) {
  const { fonts, measure, sizer } = useStudio();
  const ink = useDesignOneInk();
  const { lines, viewBox } = useMemo(() => {
    const { texts, box } = layTemplate(item, colors, 1, sizer, () => "");
    const [mx, my] = [box.width * MARGIN, box.height * MARGIN];
    return {
      viewBox: [box.x - mx, box.y - my, box.width + 2 * mx, box.height + 2 * my]
        .map((mm) => mm * PER_MM)
        .join(" "),
      lines: texts.flatMap(({ text: own, at }) => {
        const text = ink ? letteringInInk(own, ground, ink) : own;
        const layout = layoutText(text, fonts, measure);
        return layout.lines.map((line) => ({
          words: line.text,
          x: (at.x + line.xMm) * PER_MM,
          y: (at.y + line.baselineMm) * PER_MM,
          color: text.color,
          outline: text.outline,
          style: {
            fontFamily: layout.family,
            fontSize: `${layout.fontSizeMm * PER_MM}px`,
            fontWeight: layout.bold ? 700 : 400,
            fontStyle: layout.italic ? "italic" : "normal",
            letterSpacing: `${layout.letterSpacingMm * PER_MM}px`,
            textRendering: TEXT_RENDERING,
          },
        }));
      }),
    };
  }, [item, colors, fonts, ground, ink, measure, sizer]);
  return (
    <svg
      aria-hidden
      focusable="false"
      viewBox={viewBox}
      preserveAspectRatio="xMidYMid meet"
      style={{ backgroundColor: ground ?? (ink?.whiteStock ? BARE : THUMB_PAPER) }}
      className="size-full p-2 select-none"
    >
      {lines.map(({ words, x, y, color, outline, style }, i) => (
        <g key={i} style={style}>
          {outline ? (
            <text
              x={x}
              y={y}
              fill="none"
              stroke={outline.color}
              strokeWidth={outline.widthMm * 2 * PER_MM}
              strokeLinejoin="round"
            >
              {words}
            </text>
          ) : null}
          <text x={x} y={y} fill={color}>
            {words}
          </text>
        </g>
      ))}
    </svg>
  );
}
