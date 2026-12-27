import { isDarkStock } from "../engine/template/schema";
import { familyOf } from "../product-family";
import type { SampleProduct } from "./cells";
import { artOf, fits } from "./layout";
import type { Sample } from "./samples";

/**
 * Those of `samples` that can be printed on the product the way it is to be printed, in the order they are offered in:
 * the first three stand on the empty sheet of a new design.
 */
export function samplesThatFit(samples: readonly Sample[], product: SampleProduct): Sample[] {
  const family = familyOf(product.template.model);
  if (!family) return [];
  return samples
    .flatMap((sample) => {
      const place = sample.places[family];
      return place === undefined ? [] : [{ sample, place }];
    })
    .sort((a, b) => a.place - b.place || a.sample.name.localeCompare(b.sample.name, "vi"))
    .map(({ sample }) => sample)
    .filter((sample) => fits(sample, product));
}

/** Two samples that differ in colours alone: in one ink they are the same. */
const drawnAs = (sample: Sample) =>
  [sample.layout, sample.say?.isSmall ?? "", ...artOf(sample).map(({ key }) => key)].join();

/** Those shown to the customer: of two that look the same in one ink the first, or the one on the design (`onDesign`). */
export function samplesFor(
  samples: readonly Sample[],
  product: SampleProduct,
  onDesign: string | null = null,
): Sample[] {
  const all = samplesThatFit(samples, product);
  if (!isDarkStock(product.template) && !product.isOneInk) return all;
  const shown = new Map<string, Sample>();
  for (const sample of all)
    if (!shown.has(drawnAs(sample)) || sample.id === onDesign) shown.set(drawnAs(sample), sample);
  return [...shown.values()];
}
