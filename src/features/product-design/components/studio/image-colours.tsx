"use client";

import { isWhiteStock, type ImageElement } from "../../engine";
import { useImageAnalysis } from "../../image-analysis-queries";
import { IMAGE_COLOUR_LABELS as L } from "../../ink-labels";
import { BarGroup } from "./bar-overflow";
import { useStudio } from "./studio-context";

/** Dots drawn in the bar; the rest are a "+3". */
const DOTS_SHOWN = 6;

function Dots({ colours }: { colours: readonly string[] }) {
  const more = colours.length - DOTS_SHOWN;
  return (
    <span aria-hidden className="flex items-center gap-1">
      {colours.slice(0, DOTS_SHOWN).map((hex) => (
        <span
          key={hex}
          className="border-border-strong size-4 rounded-full border"
          // The colour read in the image: data, not the interface's.
          style={{ backgroundColor: hex }}
        />
      ))}
      {more > 0 ? <span className="tabular-nums">+{more}</span> : null}
    </span>
  );
}

/**
 * How the image prints, as the system read it (docs 12 §4.2 step 10, settled 2026-12-24): a line to read, nothing to
 * choose. The dots are the inks the image has in the design, so white is not among them where it
 * is not printed.
 */
export function ImageColours({
  designId,
  element,
  toneMode,
}: {
  designId: string;
  element: ImageElement;
  /** The chosen print method's (`PrintOption.toneMode`): only `PHOTO` prints a photo. */
  toneMode: string | undefined;
}) {
  const { template } = useStudio();
  const { data, isPending } = useImageAnalysis(designId, element.assetId);
  const inks = element.inks ?? [];
  const read = data?.outcome === "ANALYSED";
  const words = isPending
    ? L.reading
    : !read
      ? L.unread
      : data.tone === "CONTINUOUS"
        ? toneMode === "PHOTO" || toneMode === undefined
          ? L.photo
          : L.photoRefused
        : data.tone === "UNSURE"
          ? L.estimate(inks.length)
          : L.colours(inks.length);
  const dots = read && data.tone !== "CONTINUOUS" ? inks : [];
  const line = (
    <p
      title={dots.length > 0 ? dots.join(", ") : undefined}
      className="text-ink-secondary flex items-center gap-2 text-xs"
    >
      {dots.length > 0 ? <Dots colours={dots} /> : null}
      {words}
      {read && data.whiteBackground && !isWhiteStock(template) ? L.whiteBackground : null}
    </p>
  );
  return (
    // One of the last to go into "Thêm": it is what the customer has instead of a choice.
    <BarGroup id="image-colours" rank={1} ruled more={line}>
      <div className="whitespace-nowrap">{line}</div>
    </BarGroup>
  );
}
