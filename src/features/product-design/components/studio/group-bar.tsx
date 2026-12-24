"use client";

import { Fullscreen, Ungroup } from "lucide-react";

import { isDarkStock, type Hex } from "../../engine";
import { BarDivider, BarIconButton } from "./bar-controls";
import { BarGroup } from "./bar-overflow";
import { ColorPopover } from "./bar-popovers";
import { patchElement } from "./element-actions";
import { groupColours, recolourGroup, ungroup, type GroupSelection } from "./group-actions";
import { shrinkPlacement } from "./safe-fit";
import { useStudio } from "./studio-context";

/**
 * A group of texts in the context bar (docs 12 BR-28): each colour it prints, changed in every part that has it at
 * once, bringing it into the print frame, and taking it apart. One text of it is a click on that text. A group with a
 * locked part keeps all of it as it is.
 */
export function GroupBar({ target, readOnly }: { target: GroupSelection; readOnly: boolean }) {
  const services = useStudio();
  const { editor, template } = services;
  const { surface, element, parts } = target;
  const { locked } = element;
  const colours = groupColours(parts);
  return (
    <>
      <div className="flex shrink-0 items-center gap-2">
        {colours.map((color, i) => (
          <ColorPopover
            key={i}
            label={colours.length > 1 ? `Màu ${i + 1}` : "Màu"}
            value={color}
            warnOnKraft={isDarkStock(template)}
            disabled={locked || readOnly}
            onChange={(next: Hex) => recolourGroup(editor, target, color, next)}
          />
        ))}
      </div>
      <BarDivider />
      <BarGroup id="fit" rank={3} disabled={locked}>
        <BarIconButton
          label="Vừa vùng in"
          onClick={() =>
            patchElement(editor, target, { placement: shrinkPlacement(services, element, surface) })
          }
        >
          <Fullscreen aria-hidden />
        </BarIconButton>
      </BarGroup>
      <BarGroup id="ungroup" rank={2} disabled={locked}>
        <BarIconButton label="Tách nhóm" onClick={() => ungroup(services, target)}>
          <Ungroup aria-hidden />
        </BarIconButton>
      </BarGroup>
    </>
  );
}
