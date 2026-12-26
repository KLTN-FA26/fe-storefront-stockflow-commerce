import type { DesignDocument } from "../engine/document/schema";
import { ART_MARK } from "./art-marks";
import { artOf } from "./layout";
import type { Sample } from "./samples";

/** The keys of the drawings that lie on a design. */
const drawingsOn = ({ surfaces }: DesignDocument): string[] => [
  ...new Set(
    Object.values(surfaces).flatMap(({ background, elements }) => [
      ...(background.kind === "pattern" ? [background.drawing] : []),
      ...elements.flatMap((el) => (el.type === "shape" ? [el.drawing] : [])),
    ]),
  ),
];

/** Those of `samples` that `doc` may be, going by the drawings on it: they are worth laying beside it. */
export function samplesLike(doc: DesignDocument, samples: readonly Sample[]): Sample[] {
  const drawings = drawingsOn(doc);
  const isDrawn = drawings.length > 0;
  return samples.filter((sample) => {
    const marks = artOf(sample).map((id) => ART_MARK[id]);
    const isOf = (key: string) => marks.some((mark) => key.startsWith(mark));
    // What a sample says is on it wherever it is printed; of the other drawings each product takes its own.
    const says = sample.say ? ART_MARK[sample.say] : null;
    return (
      isDrawn === marks.length > 0 &&
      drawings.every(isOf) &&
      (says === null || drawings.some((key) => key.startsWith(says)))
    );
  });
}
