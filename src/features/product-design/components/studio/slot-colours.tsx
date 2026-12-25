"use client";

import type { Hex } from "../../engine";
import { ColorPopover } from "./bar-popovers";

/** The colours of a library drawing, a button each: any can be another colour. */
export function SlotColours({
  colors,
  onChange,
  warnOnKraft = false,
  disabled = false,
}: {
  colors: readonly Hex[];
  onChange: (slot: number, color: Hex) => void;
  warnOnKraft?: boolean;
  disabled?: boolean;
}) {
  return (
    <div className="flex shrink-0 items-center gap-2">
      {colors.map((color, slot) => (
        <ColorPopover
          key={slot}
          label={colors.length > 1 ? `Màu ${slot + 1}` : "Màu"}
          value={color}
          warnOnKraft={warnOnKraft}
          disabled={disabled}
          onChange={(next: Hex) => onChange(slot, next)}
        />
      ))}
    </div>
  );
}
