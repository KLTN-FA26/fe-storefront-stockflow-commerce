"use client";

import { PATTERN_TILE_MM, type Background } from "../../engine";
import { SliderField } from "./slider-field";
import { SlotColours } from "./slot-colours";

type PatternBackground = Extract<Background, { kind: "pattern" }>;

/** The pattern in use: a colour for each of its slots, how wide one repeat is, and how far it is turned. */
export function PatternControls({
  pattern,
  onChange,
  warnOnKraft,
  disabled,
}: {
  pattern: PatternBackground;
  /** Edits sharing a `session` (one scrub of a slider) are one undo step. */
  onChange: (next: PatternBackground, session?: string) => void;
  warnOnKraft: boolean;
  disabled: boolean;
}) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <span className="text-ink-secondary text-xs">Màu hoạ tiết</span>
        <SlotColours
          colors={pattern.colors}
          warnOnKraft={warnOnKraft}
          disabled={disabled}
          onChange={(slot, color) =>
            onChange({
              ...pattern,
              colors: pattern.colors.map((old, i) => (i === slot ? color : old)),
            })
          }
        />
      </div>
      <SliderField
        label="Cỡ hoạ tiết"
        value={pattern.scale}
        min={PATTERN_TILE_MM.min}
        max={PATTERN_TILE_MM.max}
        unit="mm"
        disabled={disabled}
        onChange={(scale, session) => onChange({ ...pattern, scale }, session)}
      />
      <SliderField
        label="Góc xoay"
        value={pattern.rotationDeg}
        min={0}
        max={180}
        unit="°"
        disabled={disabled}
        onChange={(rotationDeg, session) => onChange({ ...pattern, rotationDeg }, session)}
      />
    </div>
  );
}
