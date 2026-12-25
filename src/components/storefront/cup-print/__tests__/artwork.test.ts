import { describe, expect, it, vi } from "vitest";

import { CUP_INKS, drawCupArtwork, HILLS, MASTER_EDGES, type Edition } from "../artwork";
import { band, between, type Edge } from "../bands";

vi.mock("../fonts", () => ({ CUP_FACE: "sans-serif" }));

/** The print's height on the 12 oz cup, in millimetres. */
const HIGH = 97;
const TURNS = Array.from({ length: 721 }, (_, i) => (i / 720) * 2 * Math.PI);

/** A canvas that notes what is drawn on it. jsdom has none of its own. */
function canvasOf(width: number, height: number) {
  const names: { text: string; x: number }[] = [];
  const fills: { ink: string; cut: boolean }[] = [];
  let x = 0;
  const kept: number[] = [];
  const own: Record<string, unknown> = {
    fillStyle: "",
    globalCompositeOperation: "source-over",
    measureText: (text: string) => ({
      width: text.length * 40,
      actualBoundingBoxLeft: 0,
      actualBoundingBoxRight: text.length * 40,
      actualBoundingBoxAscent: 45,
      actualBoundingBoxDescent: 0,
    }),
    save: () => kept.push(x),
    restore: () => (x = kept.pop() ?? 0),
    translate: (by: number) => (x += by),
    fill: () =>
      fills.push({
        ink: String(own.fillStyle),
        cut: own.globalCompositeOperation === "destination-out",
      }),
    ellipse: vi.fn(),
    strokeText: () => undefined,
    fillText: (text: string) => names.push({ text, x }),
  };
  const ctx = new Proxy(own, { get: (from, key: string) => (key in from ? from[key] : () => {}) });
  const canvas = { width, height, getContext: () => ctx } as unknown as HTMLCanvasElement;
  return { canvas, names, fills, ellipse: own.ellipse };
}

describe("the hills", () => {
  it("meet themselves at the seam", () => {
    for (const edge of [MASTER_EDGES.crest, MASTER_EDGES.foot])
      for (const turn of [0, 1.3, Math.PI])
        expect(edge(turn + 2 * Math.PI)).toBeCloseTo(edge(turn), 9);
  });

  it("never draw a line or a gap thinner than a press can hold", () => {
    const shares = [...HILLS.light, 0, ...HILLS.second.flat(), ...HILLS.ground.flat(), 1].sort(
      (a, b) => a - b,
    );
    const gaps = TURNS.map((turn) => (MASTER_EDGES.foot(turn) - MASTER_EDGES.crest(turn)) * HIGH);
    const thinnest = Math.min(...shares.slice(1).map((share, i) => share - shares[i]!));
    expect(Math.min(...gaps) * thinnest).toBeGreaterThan(0.25);
  });

  it("leave the name its room at the foot", () => {
    expect(Math.max(...TURNS.map(MASTER_EDGES.foot))).toBeLessThan(0.84);
  });

  it("keeps a band between its two edges", () => {
    const [a, b]: Edge[] = [
      [
        [0, 0],
        [10, 2],
      ],
      [
        [0, 10],
        [10, 12],
      ],
    ];
    expect(between(a!, b!, 0.5)).toEqual([
      [0, 5],
      [10, 7],
    ]);
    const lineTo = vi.fn();
    const ctx = { beginPath() {}, closePath() {}, fill() {}, lineTo };
    band(ctx as unknown as CanvasRenderingContext2D, a!, b!, 0, 1);
    expect(lineTo.mock.calls).toEqual([
      [0, 0],
      [10, 2],
      [10, 12],
      [0, 10],
    ]);
  });
});

describe("drawCupArtwork", () => {
  const ink = CUP_INKS.noel[0]!.colour;

  it("sets the name twice round a cup, half a turn apart, and once on a bag's face", () => {
    const cup = canvasOf(2450, 1000);
    drawCupArtwork(cup.canvas, ink, "An");
    expect(cup.names.map((name) => name.text)).toEqual(["AN", "AN"]);
    expect(cup.names[1]!.x - cup.names[0]!.x).toBeCloseTo(117.81, 5);
    const bag = canvasOf(800, 1000);
    drawCupArtwork(bag.canvas, ink, "An");
    expect(bag.names).toHaveLength(1);
  });

  it("sets it more often round a bowl's low wall, with one of them where the lens looks", () => {
    const bowl = canvasOf(7500, 1000);
    drawCupArtwork(bowl.canvas, ink, "An", "noel", { taper: [1.07, 0.93] });
    const places = bowl.names.map(({ x }) => x / (6 * 117.81));
    expect(places).toHaveLength(6);
    // A name begins half its own length before its middle: 1 % of the wall for these two letters.
    expect(Math.min(...places.map((place) => Math.abs(place - 0.25)))).toBeLessThan(0.02);
  });

  it("keeps Vietnamese marks whole and prints no name when there is none", () => {
    const typed = canvasOf(800, 1000);
    drawCupArtwork(typed.canvas, ink, "Ơi Cà Phê".normalize("NFD"));
    expect(typed.names.map((name) => name.text).join(" ")).toBe("ƠI CÀ PHÊ");
    const empty = canvasOf(2450, 1000);
    drawCupArtwork(empty.canvas, ink, "  ");
    expect(empty.names).toEqual([]);
  });

  it("draws the star at Christmas and the sun on other days", () => {
    const drawn = (edition?: Edition) => {
      const sheet = canvasOf(2450, 1000);
      drawCupArtwork(sheet.canvas, ink, "An", edition);
      return sheet.ellipse;
    };
    expect(drawn()).not.toHaveBeenCalled();
    expect(drawn("noel")).not.toHaveBeenCalled();
    expect(drawn("thuong")).toHaveBeenCalledTimes(2);
  });

  it.each([...CUP_INKS.noel, ...CUP_INKS.thuong])(
    "prints $name in two inks and no more",
    (pair) => {
      const sheet = canvasOf(2450, 1000);
      drawCupArtwork(sheet.canvas, pair.colour, "An", "thuong");
      const inks = new Set(sheet.fills.filter((fill) => !fill.cut).map((fill) => fill.ink));
      expect([...inks].sort()).toEqual([pair.colour, pair.second].sort());
    },
  );

  it("prints one front, or both, without a ground, and prints white on clear plastic", () => {
    const names = (sides: 1 | 2, clear = false) => {
      const cup = canvasOf(2450, 1000);
      drawCupArtwork(cup.canvas, ink, "An", "noel", { sides, clear });
      return cup;
    };
    expect(names(1).names).toHaveLength(1);
    expect(names(2).names).toHaveLength(2);
    // Nothing is cut away where there is no ground to cut it from.
    expect(names(1).fills.some((fill) => fill.cut)).toBe(false);
    expect(new Set(names(1).fills.map((fill) => fill.ink)).size).toBe(2);
    expect(new Set(names(1, true).fills.map((fill) => fill.ink)).size).toBe(3);
  });

  it("keeps a name of up to sixteen letters on one line and breaks a longer one", () => {
    const lines = (name: string) => {
      const bag = canvasOf(800, 1000);
      drawCupArtwork(bag.canvas, ink, name);
      return bag.names.map((each) => each.text);
    };
    expect(lines("Trà Đường Phố")).toEqual(["TRÀ ĐƯỜNG PHỐ"]);
    expect(lines("Tiệm Trà Sữa Đường Phố X")).toHaveLength(2);
  });
});
