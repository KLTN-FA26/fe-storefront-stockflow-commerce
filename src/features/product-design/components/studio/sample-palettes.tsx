"use client";

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

import { isDarkStock, type Hex } from "../../engine";
import { isPaletteId, PALETTES, paletteOf } from "../../samples/palettes";
import type { Sample } from "../../samples/samples";
import { BAR_HIT } from "./bar-controls";
import { useSampleActions, useSamplesState } from "./samples-context";
import { useDesignOneInk, useStudio } from "./studio-context";

/** The colours the samples come in, each as a strip of its four; `own` shows those of `first`. None in one ink. */
export function SamplePalettes({ first }: { first: Sample }) {
  const { template } = useStudio();
  const palette = useSamplesState((state) => state.palette);
  const { dress } = useSampleActions();
  const isOneInk = useDesignOneInk() !== null;
  if (isOneInk) return null;
  const isDark = isDarkStock(template);
  // On a dark stock the samples are in one dark ink as they are.
  const offered = PALETTES.filter(({ id }) => id !== "one" || !isDark);
  const isOffered = offered.some(({ id }) => id === palette);
  return (
    <ToggleGroup
      type="single"
      aria-label="Bộ màu"
      value={isOffered ? palette : "own"}
      onValueChange={(id) => {
        if (isPaletteId(id)) dress(id);
      }}
      spacing={2}
      className="grid w-full grid-cols-3"
    >
      {offered.map(({ id, name }) => (
        <ToggleGroupItem
          key={id}
          value={id}
          aria-label={name}
          title={name}
          className={`border-border-default hover:border-border-strong aria-checked:border-accent aria-checked:ring-accent h-9 w-full rounded-[var(--r-md)] border p-0 aria-checked:ring-1 ${BAR_HIT}`}
        >
          <Strip colours={[...new Set(Object.values(paletteOf(id, first.colours, isDark)))]} />
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

const Strip = ({ colours }: { colours: readonly Hex[] }) => (
  <span aria-hidden className="flex size-full overflow-hidden rounded-[inherit]">
    {colours.map((backgroundColor) => (
      <span key={backgroundColor} className="h-full flex-1" style={{ backgroundColor }} />
    ))}
  </span>
);
