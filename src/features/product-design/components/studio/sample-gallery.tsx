"use client";

import { cn } from "@/lib/cn";

import type { Sample } from "../../samples/samples";
import { SampleThumb } from "./sample-thumb";
import { useSampleOnDesign, useSamplesState } from "./samples-context";
import { useSampleLook } from "./use-sample-look";

/** From here on (width by height) a product's front is so wide that two in a row would be too small to read. */
export const WIDE_FRONT = 1.6;

/** The samples on the customer's own product; the one on the design is marked. */
export function SampleGallery({
  samples,
  onPick,
}: {
  samples: readonly Sample[];
  onPick: (sample: Sample) => void;
}) {
  const shown = useSampleLook();
  const on = useSampleOnDesign();
  const wanted = useSamplesState((state) => state.wanted);
  if (!shown) return null;
  return (
    <ul
      aria-label="Các mẫu"
      className={cn("grid gap-2", shown.ratio > WIDE_FRONT ? "grid-cols-1" : "grid-cols-2")}
    >
      {samples.map((sample) => (
        <li key={sample.id}>
          <SampleTile
            sample={sample}
            {...shown}
            isOn={on === sample.id}
            isBusy={wanted?.id === sample.id}
            onPick={onPick}
          />
        </li>
      ))}
    </ul>
  );
}

/** One sample as a button that puts it on the design. */
export function SampleTile({
  sample,
  look,
  ratio,
  isOn = false,
  isBusy = false,
  onPick,
}: {
  sample: Sample;
  isOn?: boolean;
  isBusy?: boolean;
  onPick: (sample: Sample) => void;
} & NonNullable<ReturnType<typeof useSampleLook>>) {
  return (
    <button
      type="button"
      aria-label={sample.name}
      title={sample.name}
      aria-pressed={isOn}
      aria-busy={isBusy || undefined}
      onClick={() => onPick(sample)}
      className={cn(
        "hover:border-border-strong focus-visible:ring-accent block min-h-11 w-full overflow-hidden rounded-[var(--r-md)] border outline-none focus-visible:ring-2",
        isOn ? "border-accent ring-accent ring-1" : "border-border-default",
        isBusy && "opacity-60",
      )}
    >
      <SampleThumb sample={sample} look={look} ratio={ratio} />
    </button>
  );
}
