import type { DesignDocument } from "../engine/document/schema";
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
  return samples.filter((sample) => {
    const keys = new Set(artOf(sample).map(({ key }) => key));
    return (
      drawings.length > 0 === keys.size > 0 &&
      drawings.every((key) => keys.has(key)) &&
      // What a sample says is on it wherever it is printed; of the other drawings each product takes its own.
      (!sample.say || !("art" in sample.say) || drawings.includes(sample.say.art.key))
    );
  });
}
