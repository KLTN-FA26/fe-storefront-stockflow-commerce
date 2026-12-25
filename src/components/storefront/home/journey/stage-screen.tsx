import Image from "next/image";

import { cn } from "@/lib/cn";

import css from "./journey.module.css";
import { NamedCup } from "./named-cup";
import { Papers, SHOTS } from "./papers";
import { Plate } from "./plate";
import { PlateProof } from "./plate-proof";
import type { Stage, Words } from "./stages";
import { TRUCK_STILL, truckStill } from "./truck-still";
import wordsCss from "./words.module.css";

const share = (value: number) => `${value * 100}%`;

/** The truck before its model is here, and without it: the same one as a picture. */
function Truck({ ink }: { ink: string }) {
  return (
    <Image
      data-truck=""
      src={truckStill(ink)}
      alt=""
      width={TRUCK_STILL.width}
      height={TRUCK_STILL.height}
      unoptimized
      className={css.truck}
      style={{
        left: share(TRUCK_STILL.left),
        top: share(TRUCK_STILL.top),
        width: share(TRUCK_STILL.share),
      }}
    />
  );
}

/** Where the picture leaves the headline less room than the others have. */
const CHAPTERS: ReadonlySet<Words["at"]> = new Set(["print", "truck"]);

/** A headline and its one fact, where this place's picture has room for them. */
function StageWords({ words: { at, lines, figure, fact } }: { words: Words }) {
  const lettered = at === "warehouse";
  const said = (
    <>
      <h2
        className={
          lettered
            ? undefined
            : cn("heading-page", CHAPTERS.has(at) ? "text-chapter" : "text-page-title")
        }
      >
        {lines.map((line) => (
          <span key={line}>{line} </span>
        ))}
      </h2>
      <p className={lettered ? undefined : "text-lead"}>
        {figure ? <strong>{figure} </strong> : null}
        {fact}
      </p>
    </>
  );
  return (
    <div data-copy={at} className={wordsCss.words}>
      {/* Lettered on the wall at the end of the aisle: the film keeps it there (direct.ts). */}
      {lettered ? (
        <div data-wall className={wordsCss.wall}>
          <div>{said}</div>
        </div>
      ) : (
        said
      )}
    </div>
  );
}

export function StageScreen({
  stage,
  words,
  ink,
  name,
  live,
}: {
  stage: Stage;
  /** Without the film each paper has a screen of its own: which of the two this is. */
  words?: Words;
  ink: string;
  name: string;
  /** Null: as served, with what is drawn for the stacked screens alone still to come. */
  live: boolean | null;
}) {
  const paper = words?.at === "signed" ? "signed" : words ? "quote" : undefined;
  const still = paper === "signed" ? SHOTS.signatures : SHOTS.goods;
  return (
    <article data-scene={words ? undefined : stage.id} data-still={words?.at} className={css.scene}>
      <Plate
        id={stage.plate}
        lens={stage.id === "papers" ? still : undefined}
        // In the film the print is in the picture itself.
        under={live === false && stage.id === "print" ? <PlateProof ink={ink} name={name} /> : null}
      >
        {stage.id === "papers" ? <Papers name={name} {...(paper ? { only: paper } : {})} /> : null}
        {stage.id === "truck" ? (
          <div data-truck-layer className={css.truckLayer}>
            {/* The 3D truck is mounted here; once it is, the stylesheet hides the picture of it. */}
            <div data-truck-slot className={css.truckSlot} />
            <Truck ink={ink} />
          </div>
        ) : null}
      </Plate>
      {/* Without the film the opening screen's cup stays up there; the desk gets one of its own. */}
      {live === false && stage.id === "design" ? (
        <div className={css.deskCup}>
          <span className={css.cupShadow} />
          <NamedCup />
        </div>
      ) : null}
      {stage.id === "truck" ? <div data-shade className={css.shade} /> : null}
      {(words ? [words] : stage.words).map((each) => (
        <StageWords key={each.at} words={each} />
      ))}
      {stage.id === "design" ? (
        <p data-caption className={cn("text-support", wordsCss.caption)}>
          Bản in trải phẳng
        </p>
      ) : null}
    </article>
  );
}
