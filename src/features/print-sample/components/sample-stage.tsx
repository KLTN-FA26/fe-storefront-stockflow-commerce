"use client";

import { useState, type KeyboardEvent, type ReactNode } from "react";

import { LensPicture } from "@/components/storefront/print-sample-media/lens-picture";
import { SampleMediaGallery } from "@/components/storefront/print-sample-media/sample-media-gallery";
import { useLens, type Lens } from "@/components/storefront/print-sample-media/use-lens";
import { PRINT_SAMPLE_LABELS as L } from "@/constants/print-samples";
import { onTone, type Tone } from "@/constants/tones";
import { cn } from "@/lib/cn";

import { SamplePicture, isVideo, type Shown } from "./sample-picture";
import { SampleStageBar } from "./sample-stage-bar";
import css from "./sample-room.module.css";

const pane = cn(css.pane, "bg-bg-surface text-ink-primary");

/** One picture in its window, under the glass. A video has its own controls and is not looked at through it. */
function Pane({
  shown,
  caption,
  tone,
  lens,
}: {
  shown: Shown;
  caption: string | null;
  tone: Tone;
  lens: Lens;
}) {
  const near = lens.level > 0 ? 2 : 1;
  return (
    <figure {...onTone(tone)} className={pane}>
      <SamplePicture
        shown={shown}
        mode="full"
        sizes={`(min-width: 64rem) ${near * (caption ? 35 : 65)}vw, ${near * (caption ? 50 : 100)}vw`}
        glass={
          isVideo(shown)
            ? undefined
            : (picture) => (
                // Side by side each picture says what it is, in a line of its own over it.
                <LensPicture
                  label={shown.label}
                  lens={lens}
                  inset={caption ? css.captioned : undefined}
                >
                  {picture}
                </LensPicture>
              )
        }
      />
      {caption ? (
        // Its plate is of the ground's colour: seen only once the picture is magnified and runs on under the words.
        <figcaption className="bg-bg-surface text-note pointer-events-none absolute top-3 left-3 rounded-[var(--r-sm)] px-2.5 py-1 font-semibold">
          {caption}
        </figcaption>
      ) : null}
    </figure>
  );
}

interface SampleStageProps {
  /** The goods looked at, and the ground of their kind. */
  name: string;
  tone: Tone;
  roundId: string;
  roundName: string;
  /** Their photos in this round, the round's general ones last; `own` of them are the goods' own. */
  photos: readonly Shown[];
  own: number;
  /** What they can be held against: the approved design, the same goods in an earlier round. */
  references: readonly Shown[];
  /** Shown while there is neither a photo nor a design: the bare goods. */
  instead: ReactNode;
}

/**
 * The print to judge, as large as the window allows: every photo a click away, a glass to look closer, and beside it on
 * demand the design it was printed from or the sample before, under the same glass.
 */
export function SampleStage({
  name,
  tone,
  roundId,
  roundName,
  photos,
  own,
  references,
  instead,
}: SampleStageProps) {
  const [at, setAt] = useState(0);
  const [against, setAgainst] = useState<string | null>(null);
  const [gallery, setGallery] = useState<number | null>(null);
  const photo = photos[at] ?? photos[0] ?? null;
  // While the sample is in print, the design it is printed from stands there, under its name.
  const shown = photo ?? references[0] ?? null;
  const beside = (photo && references.find(({ id }) => id === against)) ?? null;
  const lens = useLens(shown?.id ?? null);

  const onKeyDown = (event: KeyboardEvent) => {
    if (gallery !== null || lens.onArrow(event) || photos.length < 2) return;
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (step) setAt((at + step + photos.length) % photos.length);
  };

  return (
    <div
      role="group"
      aria-label={L.gallery.title(name)}
      className={css.stage}
      onKeyDown={onKeyDown}
    >
      <div {...lens.under} className={cn(lens.under.className, css.panes)}>
        {beside ? <Pane shown={beside} caption={beside.label} tone={tone} lens={lens} /> : null}
        {shown ? (
          // Not keyed by the photo: the arrow keys leave the glass, and the focus on it, where they are.
          <Pane
            shown={shown}
            caption={beside ? roundName : photo ? null : shown.label}
            tone={tone}
            lens={lens}
          />
        ) : (
          <div {...onTone(tone)} className={pane}>
            {instead}
          </div>
        )}
      </div>
      {shown ? (
        <SampleStageBar
          tone={tone}
          roundName={roundName}
          photos={photos}
          own={own}
          at={photos.indexOf(shown)}
          onAt={setAt}
          references={photo ? references : []}
          against={beside?.id ?? null}
          onAgainst={setAgainst}
          lens={isVideo(shown) && !beside ? null : lens}
          onFull={photo ? () => setGallery(photos.indexOf(shown)) : undefined}
        />
      ) : null}
      <SampleMediaGallery
        roundId={roundId}
        title={name}
        media={photos.flatMap(({ media }) => (media ? [media] : []))}
        index={gallery}
        labelOf={(index) => photos[index]?.label ?? name}
        onIndexChange={(index) => {
          setGallery(index);
          if (index !== null) setAt(index);
        }}
      />
    </div>
  );
}
