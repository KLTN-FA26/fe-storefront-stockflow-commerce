import { afterEach, describe, expect, it, vi } from "vitest";

import { sizeCanvas } from "../canvas-size";
import { openFilm } from "../film";
import { openLens } from "../lens";

const laidOut = (width: number, height: number) => {
  const canvas = document.createElement("canvas");
  Object.defineProperty(canvas, "clientWidth", { value: width });
  Object.defineProperty(canvas, "clientHeight", { value: height });
  return canvas;
};
const sizeOf = ({ width, height }: HTMLCanvasElement) => [width, height];

afterEach(() => vi.unstubAllGlobals());

describe("the pixels of the film's canvases", () => {
  it("are as many as the screen has there, up to a frame 2560 wide", () => {
    vi.stubGlobal("devicePixelRatio", 1.25);
    const laptop = laidOut(1536, 864);
    expect(sizeCanvas(laptop)).toBe(true);
    expect(sizeOf(laptop)).toEqual([1920, 1080]);

    vi.stubGlobal("devicePixelRatio", 2);
    const wide = laidOut(3440, 1300);
    sizeCanvas(wide);
    expect(sizeOf(wide)).toEqual([2560, 967]);
  });

  it("are not touched while it is not laid out", () => {
    const canvas = laidOut(0, 0);
    expect(sizeCanvas(canvas)).toBe(false);
    expect(sizeOf(canvas)).toEqual([300, 150]);
  });

  it.each([
    ["the film", (canvas: HTMLCanvasElement) => openFilm(canvas)],
    ["the way to the desk", (canvas: HTMLCanvasElement) => openLens(canvas, "")],
  ])("are there before %s asks for its context", async (_, open) => {
    const canvas = laidOut(1853, 1042);
    let found: number[] = [];
    canvas.getContext = () => {
      found = sizeOf(canvas);
      return null;
    };
    expect(await open(canvas)).toBeNull();
    expect(found).toEqual([1853, 1042]);
  });
});
