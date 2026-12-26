import { describe, expect, it } from "vitest";

import { onLines } from "../samples/line-breaks";
import { FACES } from "../samples/typefaces";
import { setWords, type SetPart, type WordsAsked, type Zone } from "../samples/words";

/** Half as wide as high, a letter like the next. */
const widthOf = (text: string) => text.length * 0.5;

describe("breaking words into lines", () => {
  it("makes the longest line as short as it can be", () => {
    expect(onLines("Tiệm bánh nhà bà ngoại", 3, widthOf)).toEqual([
      ["Tiệm bánh nhà bà ngoại"],
      ["Tiệm bánh", "nhà bà ngoại"],
      ["Tiệm", "bánh nhà", "bà ngoại"],
    ]);
  });

  it("breaks a list between its things, and drops the dot the break stands for", () => {
    expect(onLines("cà phê · trà · bánh", 2, widthOf)[1]).toEqual(["cà phê", "trà · bánh"]);
  });

  it("keeps the customer's own breaks", () => {
    expect(onLines("Nhà \n Mây", 3, widthOf)).toEqual([["Nhà", "Mây"]]);
  });

  it("has no way to break a single word, or none", () => {
    expect(onLines("Phin", 3, widthOf)).toEqual([["Phin"]]);
    expect(onLines("  ", 3, widthOf)).toEqual([]);
  });
});

describe("words set in a zone", () => {
  const asked = (over: Partial<WordsAsked>): WordsAsked => ({
    name: "Phin",
    line: "",
    say: null,
    logo: null,
    face: FACES.sans,
    small: FACES.sans,
    leastMm: 2.1,
    mostMm: 70,
    widthOf,
    ...over,
  });
  const zone: Zone = { width: 100, height: 60, bulge: Infinity };
  const part = (parts: SetPart[], which: SetPart["part"]) => {
    const found = parts.find((p) => p.part === which);
    if (!found) throw new Error(`no ${which}`);
    return found;
  };
  const nameIn = (parts: SetPart[]) => {
    const name = part(parts, "name");
    if (!("content" in name)) throw new Error("no text");
    return name;
  };

  it("are as large as the zone lets them be", () => {
    const [short, long] = ["Phin", "Tiệm bánh nhà bà ngoại Sáu Thơm"].map((name) =>
      nameIn(setWords(asked({ name }), zone)),
    );
    expect(short!.sizeMm).toBeGreaterThan(long!.sizeMm);
    for (const { content, sizeMm } of [short!, long!])
      for (const line of content.split("\n"))
        expect(widthOf(line) * sizeMm).toBeLessThanOrEqual(zone.width + 1e-6);
  });

  it("break a long name rather than set it small", () => {
    const { content } = nameIn(setWords(asked({ name: "Tiệm bánh nhà bà ngoại" }), zone));
    expect(content).toContain("\n");
  });

  it("are smaller in a round zone than in a square one as large", () => {
    const words = asked({ name: "Tiệm bánh Mây" });
    const inSquare = nameIn(setWords(words, { ...zone, width: 60 }));
    const inRound = nameIn(setWords(words, { ...zone, width: 60, bulge: 2 }));
    expect(inRound.sizeMm).toBeLessThan(inSquare.sizeMm);
  });

  it("stand one under another: the logo, the name, the small line", () => {
    const parts = setWords(
      asked({ line: "từ 1998", logo: { ratio: 0.5, mostMm: Infinity } }),
      zone,
    );
    expect(parts.map((p) => p.part)).toEqual(["logo", "name", "line"]);
    const [logo, name, line] = parts.map((p) => ("y" in p ? p.y : p.baseline));
    expect(logo!).toBeLessThan(name!);
    expect(name!).toBeLessThan(line!);
  });

  it("have a logo no larger than its pixels allow, and more room themselves then", () => {
    const logoIn = (mostMm: number) => {
      const parts = setWords(asked({ logo: { ratio: 0.5, mostMm } }), zone);
      const logo = part(parts, "logo");
      if (!("widthMm" in logo)) throw new Error("no picture");
      return { logo, name: nameIn(parts) };
    };
    const sharp = logoIn(Infinity);
    const wide = sharp.logo.widthMm;
    const coarse = logoIn(0.7 * wide);
    expect(coarse.logo.widthMm).toBeLessThanOrEqual(0.7 * wide + 1e-6);
    expect(coarse.name.sizeMm).toBeGreaterThan(sharp.name.sizeMm);
    // Past half its size it would be a dot nobody recognises: there the check has to say what is wrong with it.
    expect(logoIn(1).logo.widthMm).toBeGreaterThan(0.45 * wide);
  });

  it("are a logo alone no larger than its pixels allow", () => {
    const alone = asked({ name: "", logo: { ratio: 0.5, mostMm: 70 } });
    expect(setWords(alone, zone)).toMatchObject([{ part: "logo", widthMm: 70, y: 0 }]);
  });

  it("go without a small line that could not be printed", () => {
    const line = "120 Đường số 3, Phường Tân Tạo, Thành phố Hồ Chí Minh";
    const small: Zone = { width: 24, height: 12, bulge: 2 };
    expect(setWords(asked({ line }), small).map((p) => p.part)).toEqual(["name"]);
    expect(setWords(asked({ line }), zone).map((p) => p.part)).toEqual(["name", "line"]);
  });

  it("never get so small that they cannot be printed, however long the name", () => {
    const name = "Công ty trách nhiệm hữu hạn thương mại dịch vụ Hoàng Minh";
    const tiny: Zone = { width: 12, height: 8, bulge: 2 };
    expect(nameIn(setWords(asked({ name }), tiny)).sizeMm).toBeGreaterThanOrEqual(2.1);
  });
});
