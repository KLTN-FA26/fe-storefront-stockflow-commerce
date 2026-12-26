import { describe, expect, it } from "vitest";

import {
  designInColour,
  designInOneInk,
  layoutText,
  updateElement,
  type DesignDocument,
  type DesignElement,
  type InkPlan,
  type TextElement,
} from "../engine";
import { layOut } from "../samples/layout";
import { LINE_LAYER, NAME_LAYER, type SampleWords } from "../samples/pieces";
import { contentOf, isBlank, isSameContent } from "../samples/same-design";
import { sampleOf } from "../samples/samples";
import { isAnother, saidAnew, saidSince, wordsOn } from "../samples/words-on-design";
import { settingOf } from "./samples-harness";

const { setting, blank } = settingOf("a box, all six faces");
const LOGO = { assetId: "logo", originalName: "logo.png", widthPx: 1800, heightPx: 700 };
const PHIN: SampleWords = { name: "Phin & Mây", line: "cà phê · trà · bánh", logo: null };
const laid = (words: SampleWords = PHIN) =>
  layOut(blank, sampleOf("cut-paper"), words, "own", setting);

const elementsOf = (doc: DesignDocument): DesignElement[] => doc.surfaces.TOP?.elements ?? [];
const textIn = (doc: DesignDocument, layer: string) => {
  const found = elementsOf(doc).find(
    (el): el is TextElement => el.type === "text" && el.name === layer,
  );
  if (!found) throw new Error(`no ${layer}`);
  return found;
};
const plan: InkPlan = {
  color: "#1F5B49",
  whiteStock: true,
  settingOf: (_el, color) => ({ color, amount: 50, inverse: false, photo: false }),
};

describe("the words read back from a design", () => {
  it("are those a sample was laid with", () => {
    expect(wordsOn(laid({ ...PHIN, logo: LOGO }))).toMatchObject({
      name: "PHIN & MÂY",
      logo: { assetId: "logo", widthPx: 1800, heightPx: 700 },
    });
  });

  it("are no name where the sample still stands for one", () => {
    expect(wordsOn(laid({ name: "", line: "", logo: null })).name).toBe("");
  });

  it("are none on a design no sample was laid on", () => {
    expect(wordsOn(blank)).toEqual({});
  });
});

describe("other words where a sample has put its own", () => {
  it("say the new name on every face, in capitals where the old one was", () => {
    const next = saidAnew(laid(), { name: "Bánh Nhà Na" }, setting);
    const names = Object.values(next.surfaces)
      .flatMap(({ elements }) => elements)
      .flatMap((el) => (el.type === "text" && el.name === NAME_LAYER ? [el.content] : []));
    expect(names.length).toBeGreaterThan(0);
    for (const name of names) expect(name.replace(/\s+/g, " ")).toBe("BÁNH NHÀ NA");
  });

  it("take no more room than the old ones had", () => {
    const before = laid({ ...PHIN, name: "Na" });
    const next = saidAnew(before, { name: "Tiệm bánh nhà bà ngoại Sáu Thơm" }, setting);
    const [was, now] = [before, next].map((doc) =>
      layoutText(textIn(doc, NAME_LAYER), setting.fonts, setting.measure),
    );
    expect(now!.widthMm).toBeLessThanOrEqual(1.15 * was!.widthMm + 1e-6);
  });

  it("leave everything else where the customer has put it", () => {
    const before = laid();
    const name = textIn(before, NAME_LAYER);
    const placement = { ...name.placement, u: name.placement.u + 9 };
    const moved = updateElement(before, "TOP", name.id, { placement, color: "#123456" });
    const next = textIn(saidAnew(moved, { name: "Na" }, setting), NAME_LAYER);
    expect(next).toMatchObject({ placement, color: "#123456", content: "NA" });
  });

  it("are set larger only where they are shorter", () => {
    const before = laid();
    const { sizePt } = textIn(before, NAME_LAYER);
    const sizeOf = (name: string) => textIn(saidAnew(before, { name }, setting), NAME_LAYER).sizePt;
    expect(sizeOf("Phin & Mây  ")).toBe(sizePt);
    expect(sizeOf("Nhin & Mây")).toBe(sizePt);
    expect(sizeOf("Na")).toBeGreaterThan(sizePt);
    expect(sizeOf("Na")).toBeLessThanOrEqual(1.3 * sizePt);
  });

  it("leave the letters of a name in figures as they are typed", () => {
    const before = laid();
    const { id } = textIn(before, NAME_LAYER);
    const figures = updateElement(before, "TOP", id, { content: "1998" });
    const next = textIn(saidAnew(figures, { name: "Từ 1998" }, setting), NAME_LAYER);
    expect(next.content.replace(/\s+/g, " ")).toBe("Từ 1998");
  });

  it("take the small line away when it is emptied", () => {
    const next = saidAnew(laid(), { line: " " }, setting);
    expect(elementsOf(next).some(({ name }) => name === LINE_LAYER)).toBe(false);
  });

  it("change nothing on a design without them", () => {
    expect(saidAnew(blank, { name: "Na" }, setting)).toBe(blank);
  });
});

describe("what was typed on the design itself", () => {
  // All round a cup the name is met from every side.
  const cup = settingOf("a paper cup, all round");
  const laidOnCup = (words: SampleWords) =>
    layOut(cup.blank, sampleOf("meadow"), words, "own", cup.setting);
  const before = laidOnCup(PHIN);
  const names = before.surfaces.BODY!.elements.filter(({ name }) => name === NAME_LAYER);

  it("is read wherever the name stands, letter for letter", () => {
    expect(names.length).toBeGreaterThan(1);
    const typed = updateElement(before, "BODY", names.at(-1)!.id, { content: "phin &\nMÂY!" });
    expect(saidSince(before, typed)).toEqual({ name: "phin & MÂY!" });
    expect(saidSince(typed, typed)).toEqual({});
  });

  it("is nothing when something else was changed, or a whole design came in its place", () => {
    const recoloured = updateElement(before, "BODY", names[0]!.id, { color: "#123456" });
    expect(saidSince(before, recoloured)).toEqual({});
    const other = laidOnCup({ ...PHIN, name: "Na" });
    expect(saidSince(before, other)).toEqual({});
    expect(isAnother(before, other)).toBe(true);
    expect(isAnother(before, before)).toBe(false);
  });
});

it("a sample laid again keeps what was ticked on the inks it goes on using", () => {
  const before = laid();
  const [used] = elementsOf(before).flatMap((el) => (el.type === "shape" ? el.colors : []));
  const inks = [
    { hex: used!, special: true, name: "Nhũ vàng" },
    { hex: "#ABCDEF" as const, spot: true },
  ];
  const marked: DesignDocument = { ...before, print: { ...before.print!, inks } };
  const again = layOut(marked, sampleOf("cut-paper"), { ...PHIN, name: "Na" }, "own", setting);
  expect(again.print?.inks).toEqual([inks[0]]);
});

describe("whether a sample is as it was laid", () => {
  const at = (doc: DesignDocument) => textIn(doc, NAME_LAYER);
  const before = laid();
  const still = (doc: DesignDocument) => isSameContent(contentOf(before), contentOf(doc));

  it("holds while only its words say something else", () => {
    expect(still(before)).toBe(true);
    expect(still(updateElement(before, "TOP", at(before).id, { content: "NA" }))).toBe(true);
  });

  it("does not hold once something was moved, added or taken away", () => {
    const { id, placement } = at(before);
    expect(still(updateElement(before, "TOP", id, { placement: { ...placement, u: 1 } }))).toBe(
      false,
    );
    const { TOP } = before.surfaces;
    const less = { ...before.surfaces, TOP: { ...TOP!, elements: TOP!.elements.slice(1) } };
    expect(still({ ...before, surfaces: less })).toBe(false);
    expect(still(blank)).toBe(false);
  });

  it("holds in one ink as in many", () => {
    const inked = designInOneInk(before, plan);
    expect(still(inked)).toBe(true);
    expect(still(designInColour(inked))).toBe(true);
  });

  it("does not mind what the studio reads in a logo", () => {
    const withLogo = laid({ ...PHIN, logo: LOGO });
    const logo = elementsOf(withLogo).find((el) => el.type === "image")!;
    const read = updateElement(withLogo, "TOP", logo.id, { tone: "flat", inks: ["#112233"] });
    expect(isSameContent(contentOf(withLogo), contentOf(read))).toBe(true);
  });
});

it("a design is blank until something is on one of its faces", () => {
  expect(isBlank(blank)).toBe(true);
  expect(isBlank(laid())).toBe(false);
});
