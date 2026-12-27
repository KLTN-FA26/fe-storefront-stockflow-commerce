import { describe, expect, it } from "vitest";

import { MOCK_SAMPLES } from "@/lib/api/mock-fixtures/library-samples";
import { MOCK_TEXT_TEMPLATES } from "@/lib/api/mock-fixtures/design-text-templates";

import { createSizer, type DesignDocument, type TextElement } from "../engine";
import { fakeMeasure } from "../engine/__tests__/fixtures";
import { artOf, layOut } from "../samples/layout";
import { samplesFor } from "../samples/offered";
import { samplesLike } from "../samples/recognised";
import { samplesOf } from "../samples/samples";
import { sampleListDtoSchema } from "../schemas-sample";
import {
  failsOf,
  fonts,
  PRODUCTS,
  refusalsOf,
  settingOf,
  type ProductName,
} from "./samples-harness";

const WORDS = { name: "Phin & Mây", line: "cà phê · trà", logo: null };
const LINES = ["Cảm ơn", "BẠN ĐÃ GHÉ QUÁN"];

const thanks = {
  colours: ["#DC2626", "#1E3A8A"],
  parts: [
    { content: LINES[0], fontCode: "lobster", sizePt: 48, slot: 0, xMm: 0, yMm: -8 },
    {
      content: LINES[1],
      fontCode: "oswald",
      sizePt: 14,
      slot: 1,
      xMm: 0,
      yMm: 10,
      outline: { slot: 0, widthMm: 0.7 },
    },
  ].map((part) => ({
    bold: false,
    italic: false,
    align: "center",
    letterSpacingEm: 0,
    lineHeight: 1.2,
    ...part,
  })),
};
const template = MOCK_SAMPLES.items.find(({ layout }) => layout === "WORDS")!;

/** A sample that says a text of the library over the name, as the server sends it. */
const sent = (over: { inks?: string[]; text?: object } = {}) => ({
  ...template,
  id: "worded",
  name: "Lời cảm ơn",
  placements: { CUP: 1, BOWL: 1, BOX: 1, BAG: 1 },
  pieces: [
    {
      role: "SAY",
      name: "Cảm ơn hai dòng",
      inks: ["A", "B"],
      drawingKey: null,
      width: null,
      height: null,
      room: null,
      text: thanks,
      ...over,
    },
  ],
});
const read = (dto: object) => samplesOf(sampleListDtoSchema.parse({ items: [dto] }).items);
const [sample] = read(sent());

const linesOn = (doc: DesignDocument) =>
  Object.values(doc.surfaces)
    .flatMap(({ elements }) => elements)
    .filter((el): el is TextElement => el.type === "text" && LINES.includes(el.content));

describe("a sample that says a text of the library", () => {
  it.each(Object.keys(PRODUCTS) as ProductName[])("can be stored and sent on %s", (product) => {
    const { setting, blank } = settingOf(product);
    expect(samplesFor([sample!], setting)).toEqual([sample]);
    const doc = layOut(blank, sample!, WORDS, "own", setting);
    expect([...refusalsOf(doc), ...failsOf(doc, setting)]).toEqual([]);
    const lines = linesOn(doc);
    expect(lines.length).toBeGreaterThanOrEqual(2);
    // The two are taken hold of together, and keep their measures to one another.
    const [large, small] = lines;
    expect(large!.groupId).toBeDefined();
    expect(small!.groupId).toBe(large!.groupId);
    expect(large!.sizePt / small!.sizePt).toBeCloseTo(48 / 14, 0);
    expect(small!.sizePt).toBeGreaterThanOrEqual(setting.option?.minTextPt ?? 0);
    expect(small!.outline!.widthMm).toBeGreaterThanOrEqual(setting.option?.minLineMm ?? 0);
    expect(large!.sizePt).toBeLessThanOrEqual(200);
  });

  it("says it in the colours of the palette, above the name", () => {
    const { setting, blank } = settingOf("a box, all six faces");
    const doc = layOut(blank, sample!, WORDS, "own", setting);
    const [large, small] = linesOn(doc);
    expect(large!.color).toBe(sample!.colours.A);
    expect(small!.color).toBe(sample!.colours.B);
    const sizer = createSizer(fonts, fakeMeasure);
    const face = Object.values(doc.surfaces).find(({ elements }) => elements.includes(large!))!;
    const name = face.elements.find((el) => el.name === "Tên quán")!;
    expect(sizer(small!).height).toBeGreaterThan(0);
    expect(small!.placement.v).toBeLessThan(name.placement.v);
  });

  it("leaves it out where its thin line could not be printed as small as it has to be", () => {
    const { setting, blank } = settingOf("a paper cup, one frame");
    const [fine] = read(
      sent({
        text: {
          ...thanks,
          parts: thanks.parts.map((part) => ({ ...part, outline: { slot: 0, widthMm: 0.1 } })),
        },
      }),
    );
    expect(linesOn(layOut(blank, fine!, WORDS, "own", setting))).toEqual([]);
  });

  it("leaves it out where its small letters could not be printed, and in a font the product has not", () => {
    const { setting, blank } = settingOf("a box, all six faces");
    const fine = { ...setting, option: { ...setting.option!, minTextPt: 60 } };
    const without = layOut(blank, sample!, WORDS, "own", fine);
    expect(linesOn(without)).toEqual([]);
    expect(Object.keys(without.surfaces).length).toBeGreaterThan(0);
    const plain = { ...setting, fontCodes: ["be-vietnam-pro"] };
    expect(linesOn(layOut(blank, sample!, WORDS, "own", plain))).toEqual([]);
  });

  it("needs no drawing, and may be the sample of a design without any", () => {
    const { setting, blank } = settingOf("a box, all six faces");
    expect(artOf(sample!)).toEqual([]);
    expect(samplesLike(layOut(blank, sample!, WORDS, "own", setting), [sample!])).toEqual([sample]);
  });

  it("is left out when a part of it is in a colour that is not there", () => {
    expect(read(sent({ inks: ["A"] }))).toEqual([]);
    expect(read(sent({ text: { parts: [] } }))).toEqual([]);
    // The text templates of the mock are ones it can say too.
    const { colours, parts } = MOCK_TEXT_TEMPLATES.items[0]!;
    expect(read(sent({ inks: colours.map(() => "B"), text: { colours, parts } }))).toHaveLength(1);
  });
});
