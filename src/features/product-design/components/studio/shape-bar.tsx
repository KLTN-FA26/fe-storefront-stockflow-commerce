"use client";

import { FlipHorizontal2, FlipVertical2 } from "lucide-react";

import { isDarkStock, type ShapeElement } from "../../engine";
import { BarDivider, BarIconButton, WrapSwitch } from "./bar-controls";
import { BarGroup } from "./bar-overflow";
import { BaseControls } from "./base-controls";
import { patchElement } from "./element-actions";
import type { PropertySectionProps } from "./property-sections";
import { setShapeColour } from "./shape-actions";
import { SlotColours } from "./slot-colours";
import { useStudio } from "./studio-context";

/**
 * A library shape's controls in the context bar: each of its colours, the optional base under it, flipping, and bending
 * around the cup (a cup body's sector only). A locked shape keeps all of it as it is.
 */
export function ShapeBar({ element, code, readOnly }: PropertySectionProps<ShapeElement>) {
  const { editor, surfaces, template } = useStudio();
  const surface = surfaces.byCode[code];
  if (!surface) return null;
  const { locked } = element;
  const patch = (changes: Partial<ShapeElement>) =>
    patchElement(editor, { code, surface, element }, changes);

  return (
    <>
      <SlotColours
        colors={element.colors}
        warnOnKraft={isDarkStock(template)}
        disabled={locked || readOnly}
        onChange={(slot, color) => setShapeColour(editor, element.id, slot, color)}
      />
      <BarDivider />
      <BarGroup id="shape-base" rank={1} disabled={locked}>
        <BaseControls element={element} />
      </BarGroup>
      <BarGroup id="shape-flips" rank={4} disabled={locked}>
        <BarIconButton
          label="Lật ngang"
          aria-pressed={element.flipX}
          className="aria-pressed:bg-bg-muted"
          onClick={() => patch({ flipX: !element.flipX })}
        >
          <FlipHorizontal2 aria-hidden />
        </BarIconButton>
        <BarIconButton
          label="Lật dọc"
          aria-pressed={element.flipY}
          className="aria-pressed:bg-bg-muted"
          onClick={() => patch({ flipY: !element.flipY })}
        >
          <FlipVertical2 aria-hidden />
        </BarIconButton>
      </BarGroup>
      {surface.kind === "sector" ? (
        <BarGroup id="wrap" rank={2} disabled={locked}>
          <WrapSwitch
            checked={element.wrap === true}
            disabled={locked}
            onChange={(wrap) => patch({ wrap: wrap ? true : undefined })}
          />
        </BarGroup>
      ) : null}
    </>
  );
}
