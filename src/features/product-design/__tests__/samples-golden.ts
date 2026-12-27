import type { DesignDocument } from "../engine";
import { layOut } from "../samples/layout";
import { samplesFor, samplesThatFit } from "../samples/offered";
import { PRODUCTS, SAMPLES, settingOf, type ProductName } from "./samples-harness";

// What the samples of 27/12/2026 came to on every product, while they were still written in the code: the lists in
// their order, and what each put where. The library's own samples have to come to the same.

/** One thing on a design: what it is, its colours, and its figures (mm, points). */
type Seen = [what: string, colours: string, ...figures: number[]];

/** `doc` as short as it can be said: every face's background and elements, in order. */
function seenOn({ surfaces }: DesignDocument): Seen[] {
  return Object.entries(surfaces).flatMap(([code, { background, elements }]) => [
    ...(background.kind === "pattern"
      ? [
          [
            `${code} pattern ${background.drawing.slice(0, 8)}`,
            background.colors.join(),
            background.scale,
          ] as Seen,
        ]
      : []),
    ...elements.map((el): Seen => {
      const { u, v } = el.placement;
      if (el.type === "shape")
        return [`${code} shape ${el.drawing.slice(0, 8)}`, el.colors.join(), u, v, el.widthMm];
      if (el.type === "text")
        return [`${code} text ${el.fontCode} ${el.content}`, el.color, u, v, el.sizePt];
      return [`${code} ${el.type}`, "", u, v];
    }),
  ]);
}

export type Golden = Record<string, { offered: string[]; laid: Record<string, Seen[]> }>;

export function goldenNow(): Golden {
  const golden: Golden = {};
  for (const product of Object.keys(PRODUCTS) as ProductName[])
    for (const isOneInk of [false, true]) {
      const { setting, blank } = settingOf(product, isOneInk);
      const words = { name: "Phin Đen", line: "Since 2018", logo: null };
      const laid = samplesThatFit(SAMPLES, setting).map((sample): [string, Seen[]] => [
        sample.name,
        seenOn(layOut(blank, sample, words, "own", setting)),
      ]);
      golden[`${product}${isOneInk ? ", one ink" : ""}`] = {
        offered: samplesFor(SAMPLES, setting).map(({ name }) => name),
        laid: Object.fromEntries(laid),
      };
    }
  return golden;
}
