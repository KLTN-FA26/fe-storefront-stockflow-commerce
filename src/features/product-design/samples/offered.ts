import { isDarkStock, type ProductModel } from "../engine/template/schema";
import type { SampleProduct } from "./cells";
import { fits } from "./layout";
import { sampleOf, type Sample, type SampleId } from "./samples";

/** What is offered for a product, the most fitting first: the first three stand on the empty sheet of a new design. */
const FOR = {
  cup: [
    "drink-cool",
    "cut-paper",
    "meadow",
    "saigon-coffee",
    "blocks",
    "slow-down",
    "ring-coffee",
    "wildflowers",
    "waves",
    "ring-leaves",
    "coffee",
    "every-morning",
    "blue-ware",
    "ring-flowers",
    "contours",
    "lucky-red",
    "ring-new-year",
    "new-year-words",
    "plain",
  ],
  bowl: [
    "steaming",
    "cut-paper",
    "meadow",
    "dishes",
    "blocks",
    "wildflowers",
    "ring-dishes",
    "waves",
    "blue-ware",
    "ring-leaves",
    "ring-flowers",
    "lucky-red",
    "ring-new-year",
    "plain",
  ],
  box: [
    "open-to-joy",
    "so-tasty",
    "lucky-red",
    "meadow",
    "blue-ware",
    "blocks",
    "cake-joy",
    "ring-flowers",
    "waves",
    "handmade",
    "dishes",
    "ring-leaves",
    "evening-flowers",
    "contours",
    "new-year-words",
    "ring-new-year",
    "word-wall",
    "plain",
  ],
  bag: [
    "thank-you",
    "blocks",
    "cut-paper",
    "meadow",
    "ring-flowers",
    "see-you",
    "saigon-coffee",
    "ring-leaves",
    "so-tasty",
    "wildflowers",
    "ring-coffee",
    "ring-dishes",
    "contours",
    "handmade",
    "lucky-red",
    "ring-new-year",
    "plain",
  ],
} as const satisfies Record<string, readonly SampleId[]>;

/** A bowl is a cup much wider than it is high. */
const BOWL_SHAPE = 0.75;

function familyOf(model: ProductModel): keyof typeof FOR | null {
  switch (model.kind) {
    case "parametric-cup":
      return model.heightMm < BOWL_SHAPE * model.topDiameterMm ? "bowl" : "cup";
    case "parametric-box":
      return "box";
    case "parametric-bag":
      // The boxes from before a box had a lid to print on were laid out as low, wide bags.
      return model.heightMm < model.widthMm / 2 ? "box" : "bag";
    case "gltf":
      return null;
  }
}

/** The samples that can be printed on the product the way it is to be printed. */
export function samplesThatFit(product: SampleProduct): Sample[] {
  const family = familyOf(product.template.model);
  return family ? FOR[family].map(sampleOf).filter((sample) => fits(sample, product)) : [];
}

/** Two samples that differ in colours alone: in one ink they are the same. */
const drawnAs = ({ look, say }: Sample) => `${look.uses.join()}|${say ?? ""}`;

/** Those shown to the customer: of two that look the same in one ink the first, or the one on the design (`onDesign`). */
export function samplesFor(product: SampleProduct, onDesign: string | null = null): Sample[] {
  const all = samplesThatFit(product);
  if (!isDarkStock(product.template) && !product.isOneInk) return all;
  const shown = new Map<string, Sample>();
  for (const sample of all)
    if (!shown.has(drawnAs(sample)) || sample.id === onDesign) shown.set(drawnAs(sample), sample);
  return [...shown.values()];
}
