"use client";

import { isWhiteStock, type ImageElement } from "../../engine";
import { hexReadsWhite } from "../../engine/document/inks";
import { useImageAnalysis } from "../../image-analysis-queries";
import { IMAGE_COLOUR_LABELS as L } from "../../ink-labels";
import { BarGroup } from "./bar-overflow";
import { useEditorState, useStudio } from "./studio-context";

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
 * choose. The dots are the inks the image has in the design, so white is not among them on a white stock.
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
  const readOnly = useEditorState((state) => state.readOnly);
  const whiteStock = isWhiteStock(template);
  const { data, isPending } = useImageAnalysis(designId, element.assetId);
  const read = data?.outcome === "ANALYSED";
  // A design that can no longer be changed is not written to (`useImageInks`): one sent before 2026-12-24 may say
  // nothing of its images, so the reading itself is shown.
  const inks =
    readOnly && read
      ? data.dominantColours.filter((hex) => !(whiteStock && hexReadsWhite(hex)))
      : (element.inks ?? []);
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
      {read && data.whiteBackground && !whiteStock ? L.whiteBackground : null}
    </p>
  );
  return (
    <BarGroup id="image-colours" rank={6} more={line}>
      <div className="whitespace-nowrap">{line}</div>
    </BarGroup>
  );
}
