"use client";

import { isCylindricalCup, medianStretch } from "../../engine";
import { STUDIO_RECT_NOTE } from "../../print-labels";
import { useStudio } from "./studio-context";

/**
 * Under the 2D view of a tapered cup drawn as a RECT_MEDIAN rectangle (the method prints the formed cup): sizes read
 * along the wall's middle, and on the cup the art grows near the rim and shrinks near the base. Nothing on the sector,
 * a straight cup or a bag, where the 2D sizes are the cup's own.
 */
export function RectSizeNote() {
  const { template, surfaces } = useStudio();
  const { model } = template;
  if (model.kind !== "parametric-cup" || isCylindricalCup(model)) return null;
  const body = template.printAreas[0];
  if (!body || surfaces.byCode[body.code]?.kind !== "rect") return null;
  const { topPct, bottomPct } = medianStretch(model);
  return (
    <p className="text-ink-secondary border-border-default shrink-0 border-t px-3 py-1.5 text-xs">
      {STUDIO_RECT_NOTE(topPct, bottomPct)}
    </p>
  );
}
