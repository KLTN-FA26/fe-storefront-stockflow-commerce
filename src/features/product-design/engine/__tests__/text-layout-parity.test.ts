/**
 * The Backoffice authors the text templates with its own copy of `layoutText`: both sides run the same cases against the
 * same numbers, so a template lands in the studio where it was drawn.
 */
import { expect, it } from "vitest";

import { layoutText } from "../render/text-layout";
import { textEl } from "./fixtures";
import { LAYOUT_CASES, LAYOUT_EXPECTED, measureCase } from "./text-layout-cases";

const round = (mm: number) => Math.round(mm * 1000) / 1000 || 0;

it.each(LAYOUT_CASES)("lays out like the Backoffice editor: $name", ({ name, style }) => {
  const layout = layoutText(textEl("t", style), {}, measureCase);
  expect([
    round(layout.widthMm),
    round(layout.heightMm),
    layout.lines.map((line) => [line.xMm, line.widthMm, line.baselineMm].map(round)),
  ]).toEqual(LAYOUT_EXPECTED[name]);
});
