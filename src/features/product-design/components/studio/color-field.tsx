"use client";

import { useId, useState } from "react";
import { create } from "zustand";

import { Alert } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import {
  BARE,
  hexReadsWhite,
  hexSchema,
  isNearWhite,
  PRINT_SWATCHES,
  type Hex,
} from "../../engine";
import { INK_LABELS, ONE_INK_LABELS } from "../../ink-labels";
import { useDesignInks, useDesignOneInk } from "./studio-context";

const MAX_RECENT = 6;
const KRAFT_WARNING = "Chất liệu này khó lên màu trắng hoặc rất nhạt.";

/** What a screen reader says for each print swatch (print data, like the swatches themselves). */
const SWATCH_NAMES: Readonly<Record<string, string>> = {
  "#000000": "Đen",
  "#FFFFFF": "Trắng",
  "#374151": "Xám đậm",
  "#9CA3AF": "Xám nhạt",
  "#DC2626": "Đỏ",
  "#F97316": "Cam",
  "#FACC15": "Vàng",
  "#16A34A": "Xanh lá",
  "#2563EB": "Xanh dương",
  "#1E3A8A": "Xanh navy",
  "#7C3AED": "Tím",
  "#78350F": "Nâu",
};

/**
 * The custom colours picked during this visit, newest first: shared by every colour field, kept
 * for the session only (not in storage, so a new visit starts with the print swatches alone).
 */
export const useRecentColors = create<{
  colors: readonly Hex[];
  remember(color: Hex): void;
}>((set) => ({
  colors: [],
  remember: (color) =>
    set((state) => ({
      colors: [color, ...state.colors.filter((c) => c !== color)].slice(0, MAX_RECENT),
    })),
}));

/** `#RRGGBB` or `RRGGBB` in either case as an upper-case `Hex`; `null` when it is not one. */
function parseHex(text: string): Hex | null {
  const trimmed = text.trim();
  const parsed = hexSchema.safeParse(trimmed.startsWith("#") ? trimmed : `#${trimmed}`);
  return parsed.success ? parsed.data : null;
}

/** Digits so far of a code that may still become valid: no complaint while it is being typed. */
const isIncomplete = (text: string) => /^#?[0-9a-f]{0,5}$/i.test(text.trim());

const swatchLabel = (hex: Hex) => {
  const name = SWATCH_NAMES[hex];
  return name ? `${name} ${hex}` : hex;
};

const SWATCH_GRID = "grid grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-2";
const SWATCH =
  "border-border-strong aria-pressed:ring-accent aria-pressed:ring-offset-bg-surface size-11 rounded-full aria-pressed:ring-2 aria-pressed:ring-offset-2";

type ColorFieldProps = {
  value: Hex;
  onChange: (value: Hex) => void;
  label: string;
  warnOnKraft?: boolean;
  /**
   * The field that chooses the one ink of a design: every colour, but on a white stock no white, which prints
   * nothing.
   */
  forInk?: { whiteStock: boolean };
};

/**
 * The colour of one thing the design prints. In a design in one ink it is that ink, or on a white stock left bare;
 * else any (`AnyColourField`).
 */
export function ColorField(props: ColorFieldProps) {
  const ink = useDesignOneInk();
  return ink && !props.forInk ? (
    <InkOrBareField {...props} ink={ink} />
  ) : (
    <AnyColourField {...props} />
  );
}

/** Ink, or none: what a part of a design in one ink may be. */
function InkOrBareField({
  value,
  onChange,
  label,
  ink,
}: Pick<ColorFieldProps, "value" | "onChange" | "label"> & {
  ink: { color: Hex; whiteStock: boolean };
}) {
  const labelId = useId();
  const choices = [
    { hex: ink.color, name: `${ONE_INK_LABELS.ink} ${ink.color}` },
    ...(ink.whiteStock ? [{ hex: BARE, name: ONE_INK_LABELS.bare }] : []),
  ];
  return (
    <div role="group" aria-labelledby={labelId} className="flex flex-col gap-2">
      <span id={labelId} className="text-ink-secondary text-xs">
        {label}
      </span>
      <div className={SWATCH_GRID}>
        {choices.map(({ hex, name }) => (
          <Button
            key={hex}
            type="button"
            variant="outline"
            size="icon"
            aria-label={name}
            title={name}
            aria-pressed={hex === value}
            onClick={() => onChange(hex)}
            style={{ backgroundColor: hex }}
            className={SWATCH}
          />
        ))}
      </div>
      <p className="text-ink-tertiary text-xs">{ONE_INK_LABELS.onlyInk}</p>
    </div>
  );
}

/**
 * A colour picker for print inks: the `PRINT_SWATCHES`, the six most recent custom colours of
 * the session, and a `#RRGGBB` field (a valid code applies as soon as it is complete; an invalid
 * one is put back when the field is left). With `warnOnKraft` a near-white colour says that kraft
 * paper cannot print it (the preflight rule's threshold).
 */
function AnyColourField({ value, onChange, label, warnOnKraft = false, forInk }: ColorFieldProps) {
  const labelId = useId();
  const hintId = useId();
  const recent = useRecentColors((state) => state.colors);
  const remember = useRecentColors((state) => state.remember);
  const [draft, setDraft] = useState<string | null>(null);
  const invalid = draft !== null && parseHex(draft) === null && !isIncomplete(draft);
  const isOffered = (hex: Hex) => !(forInk?.whiteStock && hexReadsWhite(hex));
  const inks = useDesignInks().filter((ink) => isOffered(ink.hex));

  const edit = (text: string) => {
    setDraft(text);
    const hex = parseHex(text);
    if (hex && isOffered(hex)) onChange(hex);
  };
  const settle = () => {
    const hex = draft === null ? null : parseHex(draft);
    if (hex && !PRINT_SWATCHES.includes(hex)) remember(hex);
    setDraft(null);
  };

  return (
    <div role="group" aria-labelledby={labelId} className="flex flex-col gap-2">
      <span id={labelId} className="text-ink-secondary text-xs">
        {label}
      </span>
      {inks.length > 0 ? (
        <>
          <span className="text-ink-secondary text-xs">{INK_LABELS.inkSwatches}</span>
          <div className={SWATCH_GRID}>
            {inks.map((ink) => (
              <Button
                key={ink.hex}
                type="button"
                variant="outline"
                size="icon"
                aria-label={ink.name ? `${ink.name} (${ink.hex})` : swatchLabel(ink.hex)}
                aria-pressed={ink.hex === value}
                onClick={() => onChange(ink.hex)}
                style={{ backgroundColor: ink.hex }}
                className={SWATCH}
              />
            ))}
          </div>
          {/* A colour picked below is added to the ink list (FE-02 §A4: every colour is an ink). */}
          <span className="text-ink-secondary text-xs">{INK_LABELS.addInk}</span>
        </>
      ) : null}
      <div className={SWATCH_GRID}>
        {[...PRINT_SWATCHES, ...recent]
          .filter((swatch) => isOffered(swatch) && !inks.some((ink) => ink.hex === swatch))
          .map((swatch) => (
            <Button
              key={swatch}
              type="button"
              variant="outline"
              size="icon"
              aria-label={swatchLabel(swatch)}
              aria-pressed={swatch === value}
              onClick={() => onChange(swatch)}
              style={{ backgroundColor: swatch }}
              className={SWATCH}
            />
          ))}
      </div>
      <div className="flex items-center gap-2">
        <span
          aria-hidden
          className="border-border-strong size-11 shrink-0 rounded-[var(--r-md)] border"
          style={{ backgroundColor: value }}
        />
        <Input
          aria-label="Mã màu (#RRGGBB)"
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? hintId : undefined}
          value={draft ?? value}
          maxLength={7}
          autoComplete="off"
          spellCheck={false}
          onChange={(event) => edit(event.target.value)}
          onBlur={settle}
          onKeyDown={(event) => {
            if (event.key === "Enter") settle();
          }}
          className="h-11 rounded-[var(--r-md)] font-mono uppercase tabular-nums"
        />
      </div>
      {invalid ? (
        <p id={hintId} className="text-danger-ink text-xs">
          Nhập mã màu dạng #RRGGBB.
        </p>
      ) : null}
      <div role="status">
        {warnOnKraft && isNearWhite(value) ? <Alert tone="warning">{KRAFT_WARNING}</Alert> : null}
      </div>
    </div>
  );
}
