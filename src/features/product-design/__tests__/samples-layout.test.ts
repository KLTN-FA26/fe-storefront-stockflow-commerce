import { describe, expect, it } from "vitest";

import { designInOneInk, isWhiteStock, type DesignDocument, type PrintAreaCode } from "../engine";
import { colourUnder } from "../engine/document/ink-under";
import { inksOfBackground, inksOfElement } from "../engine/document/inks";
import { artOf, layOut } from "../samples/layout";
import { samplesFor } from "../samples/offered";
import { NAME_LAYER, NO_NAME, type SampleSetting, type SampleWords } from "../samples/pieces";
import {
  failsOf,
  PRODUCTS,
  refusalsOf,
  settingOf,
  type ProductName,
  sampleNamed,
  SAMPLES,
} from "./samples-harness";

const LOGO = { assetId: "logo", originalName: "logo.png", widthPx: 1800, heightPx: 700 };
const WORDS: Record<string, SampleWords> = {
  "a short name": { name: "Ụt", line: "", logo: null },
  "a name and a line": { name: "Phin & Mây", line: "cà phê · trà · bánh", logo: null },
  "a long name and a long line": {
    name: "Tiệm bánh nhà bà ngoại Sáu Thơm",
    line: "120 Đường số 3, Phường Tân Tạo, Thành phố Hồ Chí Minh",
    logo: null,
  },
  "a logo alone": { name: "", line: "", logo: LOGO },
  "a logo and a name": { name: "Phin & Mây", line: "từ 1998", logo: LOGO },
  nothing: { name: "", line: "", logo: null },
};
const products = Object.keys(PRODUCTS) as ProductName[];

const contents = (doc: DesignDocument) =>
  Object.entries(doc.surfaces).filter(
    ([, surface]) => surface.elements.length > 0 || surface.background.kind !== "none",
  );
const textsOf = (doc: DesignDocument, layer: string) =>
  Object.values(doc.surfaces)
    .flatMap(({ elements }) => elements)
    .flatMap((el) => (el.type === "text" && el.name === layer ? [el] : []));
const coloursOn = (doc: DesignDocument) =>
  new Set(
    Object.values(doc.surfaces).flatMap(({ background, elements }) => [
      ...inksOfBackground(background),
      ...elements.flatMap(inksOfElement),
    ]),
  );

describe.each(products)("samples on %s", (product) => {
  const { setting, blank } = settingOf(product);
  const offered = samplesFor(SAMPLES, setting);

  it("offers several, the bare name among them", () => {
    expect(offered.length).toBeGreaterThanOrEqual(8);
    expect(offered.map(({ name }) => name)).toContain("Chỉ tên quán");
  });

  it.each(Object.keys(WORDS))("can all be stored and sent as they are with %s", (words) => {
    const failing = offered.flatMap((sample) => {
      const doc = layOut(blank, sample, WORDS[words]!, "own", setting);
      return [...refusalsOf(doc), ...failsOf(doc, setting)].map((why) => `${sample.name}: ${why}`);
    });
    expect(failing).toEqual([]);
  });
});

const BLACK = "#000000";
const WHITE = "#FFFFFF";
/** `doc` as "1 màu" prints it. */
const inOneInk = (doc: DesignDocument, { template }: SampleSetting) =>
  designInOneInk(doc, {
    color: BLACK,
    whiteStock: isWhiteStock(template),
    settingOf: () => ({ amount: 6, inverse: false, photo: false, color: BLACK }),
  });
/** The layers of `doc` that cannot be read on what they lie on, and those that were put out of sight. */
const lostOn = ({ surfaces, library = {} }: DesignDocument) =>
  Object.values(surfaces).flatMap(({ background, elements }) =>
    elements.flatMap((el, i) => {
      if (el.type !== "text") return el.hidden ? [el.name] : [];
      const below = elements.slice(0, i);
      const { under, plain } = colourUnder(el.placement, below, library, background);
      const isOnPattern = under === null && !plain;
      return isOnPattern || (under ?? WHITE) === el.color ? [el.name] : [];
    }),
  );

describe.each(products)("samples in one ink on %s", (product) => {
  const { setting, blank } = settingOf(product, true);
  const offered = samplesFor(SAMPLES, setting);

  it("are several, and lose neither a word nor a drawing", () => {
    expect(offered.length).toBeGreaterThanOrEqual(6);
    const lost = offered.flatMap((sample) => {
      const doc = layOut(blank, sample, WORDS["a name and a line"]!, "own", setting);
      const one = inOneInk(doc, setting);
      return [...lostOn(one), ...failsOf(one, setting)].map((what) => `${sample.name}: ${what}`);
    });
    expect(lost).toEqual([]);
  });
});

describe("laying a sample", () => {
  const { setting, blank } = settingOf("a box, all six faces");
  const phin = WORDS["a name and a line"]!;

  it("dresses every printed face, and puts the name on the lid", () => {
    const doc = layOut(blank, sampleNamed("Cắt giấy"), phin, "own", setting);
    expect(contents(doc).map(([code]) => code)).toEqual([
      "TOP",
      "FRONT",
      "BACK",
      "LEFT",
      "RIGHT",
      "BOTTOM",
    ]);
    const name = doc.surfaces.TOP?.elements.find((el) => el.name === NAME_LAYER);
    expect(name?.type === "text" && name.content.replace("\n", " ")).toBe("PHIN & MÂY");
  });

  it("leaves a face alone that the print choice does not print", () => {
    const lid = settingOf("a box, the lid alone");
    const doc = layOut(lid.blank, sampleNamed("Ngon hết sảy"), phin, "own", lid.setting);
    expect(contents(doc).map(([code]) => code)).toEqual(["TOP" satisfies PrintAreaCode]);
  });

  it("takes the place of what was on the design, and brings its drawings", () => {
    const first = layOut(blank, sampleNamed("Đồng hoa"), phin, "own", setting);
    const doc = layOut(first, sampleNamed("Chỉ tên quán"), phin, "own", setting);
    expect(contents(doc).map(([code]) => code)).toEqual(["TOP", "FRONT", "BACK"]);
    const waves = layOut(blank, sampleNamed("Sóng biển"), phin, "own", setting);
    const { background } = waves.surfaces.TOP!;
    expect(background.kind === "pattern" && waves.library?.[background.drawing]).toBeTruthy();
  });

  it("says what a shop without a name yet has to fill in", () => {
    const doc = layOut(blank, sampleNamed("Đồng hoa"), WORDS.nothing!, "own", setting);
    expect(textsOf(doc, NAME_LAYER).map(({ content }) => content)).toEqual([NO_NAME]);
  });

  it("lays the logo in the name's place when there is no name", () => {
    const doc = layOut(blank, sampleNamed("Chỉ tên quán"), WORDS["a logo alone"]!, "own", setting);
    const lid = doc.surfaces.TOP?.elements ?? [];
    expect(lid.map(({ type }) => type)).toEqual(["image"]);
    const [logo] = lid;
    if (logo?.type !== "image") throw new Error("no logo");
    expect(logo.widthMm / logo.heightMm).toBeCloseTo(1800 / 700, 3);
  });

  it("does nothing where it cannot be printed", () => {
    const { setting: framed, blank: cup } = settingOf("a paper cup, one frame");
    expect(samplesFor(SAMPLES, framed).map(({ name }) => name)).not.toContain("Sóng biển");
    expect(layOut(cup, sampleNamed("Sóng biển"), phin, "own", framed)).toBe(cup);
  });
});

describe("the colours of a sample", () => {
  const phin = WORDS["a name and a line"]!;

  it("are its own, or the palette chosen instead", () => {
    const { setting, blank } = settingOf("a box, all six faces");
    const own = coloursOn(layOut(blank, sampleNamed("Đồng hoa"), phin, "own", setting));
    expect([...own].sort()).toEqual(["#1F5B49", "#3F5E96", "#C8472F", "#E7A33A"]);
    const sea = coloursOn(layOut(blank, sampleNamed("Đồng hoa"), phin, "sea", setting));
    expect([...sea].sort()).toEqual(["#1E3557", "#2F6FA3", "#7FB6C9", "#E08A4F"]);
    const one = coloursOn(layOut(blank, sampleNamed("Đồng hoa"), phin, "one", setting));
    expect([...one]).toEqual(["#1F5B49"]);
  });

  it("are fewer where the method prints fewer", () => {
    const { setting, blank } = settingOf("a paper cup, one frame");
    const doc = layOut(blank, sampleNamed("Đồng hoa"), phin, "own", setting);
    expect(coloursOn(doc).size).toBe(3);
  });

  it("are one dark ink on brown paper", () => {
    const { setting, blank } = settingOf("a brown bag, all faces");
    const doc = layOut(blank, sampleNamed("Khối hình"), phin, "own", setting);
    expect([...coloursOn(doc)]).toEqual(["#2A1D16"]);
  });

  it("leave no colour behind that only the design before used", () => {
    const { setting, blank } = settingOf("a box, all six faces");
    const before = layOut(blank, sampleNamed("Đồng hoa"), phin, "own", setting);
    const doc = layOut(before, sampleNamed("Vân đất"), phin, "own", setting);
    expect(doc.print?.inks.map(({ hex }) => hex) ?? []).not.toContain("#C8472F");
  });
});

it("needs no more drawings than it says", () => {
  const { setting, blank } = settingOf("a brown bowl, all round");
  const steaming = sampleNamed("Nóng hổi");
  const needed = new Set(artOf(steaming).map(({ key }) => key));
  const art = new Map([...setting.art].filter(([id]) => needed.has(id)));
  const words = WORDS["a name and a line"]!;
  const [all, few] = [setting, { ...setting, art }].map((s) =>
    layOut(blank, steaming, words, "own", { ...s, newId: () => "same" }),
  );
  expect(few).toEqual(all);
});
