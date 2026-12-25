import { Maximize2, Play, ZoomIn, ZoomOut } from "lucide-react";

import { PRINT_SAMPLE_LABELS as L } from "@/constants/print-samples";
import { onTone, type Tone } from "@/constants/tones";
import { cn } from "@/lib/cn";

import { SamplePicture, isVideo, type Shown } from "./sample-picture";
import css from "./sample-room.module.css";

import type { Lens } from "@/components/storefront/print-sample-media/use-lens";

const tile = cn(
  css.tile,
  "relative block shrink-0 overflow-hidden rounded-[var(--r-sm)] bg-bg-surface transition-opacity",
);
/** The ring round the tile whose picture stands on the stage, in the page's ink and not that of the tile's ground. */
const ring = "block rounded-[var(--r-sm)] outline-offset-2";
const onStage = "outline-ink-primary outline-2";
const label = "text-note mt-1.5 block whitespace-nowrap";

/** One of them, whole on the ground of its goods; a photograph with its surroundings fills the tile. */
function Tile({ shown, tone }: { shown: Shown; tone: Tone }) {
  const cutOut = shown.media?.contentType !== "image/jpeg" && !isVideo(shown);
  return (
    <span {...onTone(tone)} className={tile}>
      <SamplePicture
        shown={shown}
        mode="thumb"
        sizes="96px"
        {...(cutOut ? { className: "object-contain" } : {})}
      />
      {isVideo(shown) ? (
        <span className="bg-stock-ink/45 text-stock-white absolute inset-0 grid place-items-center">
          <Play aria-hidden="true" className="size-5 fill-current" />
        </span>
      ) : null}
    </span>
  );
}

const iconButton =
  "hover:bg-bg-subtle inline-flex size-11 cursor-pointer items-center justify-center rounded-[var(--r-sm)] transition-colors disabled:cursor-default disabled:opacity-40";

interface SampleStageBarProps {
  /** The ground of the goods. */
  tone: Tone;
  roundName: string;
  photos: readonly Shown[];
  own: number;
  at: number;
  onAt: (index: number) => void;
  references: readonly Shown[];
  against: string | null;
  onAgainst: (id: string | null) => void;
  /** None for a video. */
  lens: Lens | null;
  /** None while only the design is there to see. */
  onFull?: (() => void) | undefined;
}

/** Under the print: its photos, what it can be held against, and the glass. */
export function SampleStageBar({
  tone,
  roundName,
  photos,
  own,
  at,
  onAt,
  references,
  against,
  onAgainst,
  lens,
  onFull,
}: SampleStageBarProps) {
  /** Photos of one kind, and under them what they are. */
  const strip = (from: number, to: number, name: string, said: string) => (
    <div className="shrink-0">
      <ul aria-label={name} className="flex gap-3">
        {photos.slice(from, to).map((photo, index) => (
          <li key={photo.id}>
            <button
              type="button"
              aria-label={`Xem ${photo.label}`}
              aria-current={from + index === at || undefined}
              className={cn(
                ring,
                "cursor-pointer transition-opacity",
                from + index === at ? onStage : "opacity-75 hover:opacity-100",
              )}
              onClick={() => onAt(from + index)}
            >
              <Tile shown={photo} tone={tone} />
            </button>
          </li>
        ))}
      </ul>
      <span aria-hidden="true" className={label}>
        {said}
      </span>
    </div>
  );
  const several = photos.length > 1;
  return (
    <div className={css.bar}>
      {several || references.length > 0 ? (
        <div className={css.tiles}>
          {several && own > 0 ? strip(0, own, "Ảnh của mặt hàng", roundName) : null}
          {several && own < photos.length
            ? strip(own, photos.length, L.generalMedia, L.generalMedia)
            : null}
          {references.length > 0 ? (
            <div
              role="group"
              aria-label="So với"
              className={cn(
                "flex shrink-0 gap-x-5",
                several && "border-border-default border-l pl-6",
              )}
            >
              <span aria-hidden="true" className={cn(css.beside, "text-note flex items-center")}>
                So với
              </span>
              {references.map((reference) => {
                const pressed = reference.id === against;
                return (
                  <button
                    key={reference.id}
                    type="button"
                    aria-pressed={pressed}
                    className="group/ref shrink-0 cursor-pointer text-left"
                    onClick={() => onAgainst(pressed ? null : reference.id)}
                  >
                    <span aria-hidden="true" className={cn(ring, "w-fit", pressed && onStage)}>
                      <Tile shown={reference} tone={tone} />
                    </span>
                    <span
                      className={cn(
                        label,
                        "font-semibold underline-offset-4 group-hover/ref:underline",
                      )}
                    >
                      {reference.label}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>
      ) : null}
      <div className="flex shrink-0 items-center gap-1">
        {lens ? (
          <>
            <button
              type="button"
              aria-label={L.gallery.zoomOut}
              disabled={lens.level === 0}
              className={iconButton}
              onClick={lens.farther}
            >
              <ZoomOut aria-hidden="true" className="size-5" />
            </button>
            <button
              type="button"
              aria-label={L.gallery.zoomIn}
              disabled={lens.nearest}
              className={iconButton}
              onClick={lens.nearer}
            >
              <ZoomIn aria-hidden="true" className="size-5" />
            </button>
          </>
        ) : null}
        {onFull ? (
          <button
            type="button"
            aria-label="Xem toàn màn hình"
            className={iconButton}
            onClick={onFull}
          >
            <Maximize2 aria-hidden="true" className="size-5" />
          </button>
        ) : null}
      </div>
    </div>
  );
}
