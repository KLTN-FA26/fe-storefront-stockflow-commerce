import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { cutoutFile, readCutoutImage } from "../components/studio/cutout-image";

/** Fakes of what jsdom lacks: a decoder and a 2D canvas that answer with the sizes they were asked for. */
let decoded = { width: 0, height: 0 };
const close = vi.fn();

beforeEach(() => {
  close.mockClear();
  vi.stubGlobal(
    "createImageBitmap",
    vi.fn(async () => ({ ...decoded, close })),
  );
  vi.stubGlobal(
    "ImageData",
    class {
      constructor(
        public data: Uint8ClampedArray,
        public width: number,
        public height: number,
      ) {}
    },
  );
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    drawImage: vi.fn(),
    putImageData: vi.fn(),
    getImageData: (_x: number, _y: number, width: number, height: number) => ({
      data: new Uint8ClampedArray(4),
      width,
      height,
    }),
  } as unknown as CanvasRenderingContext2D);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const sizes = async (width: number, height: number, leastScale: number) => {
  decoded = { width, height };
  const { full, preview } = await readCutoutImage(new Blob(["x"]), leastScale);
  return [full.width, full.height, preview.width, preview.height];
};

describe("readCutoutImage", () => {
  it("reads an image as it is stored, and a copy of at most 800 px to try settings on", async () => {
    expect(await sizes(4000, 2000, 0)).toEqual([4000, 2000, 800, 400]);
    expect(await sizes(300, 200, 0)).toEqual([300, 200, 300, 200]);
    expect(close).toHaveBeenCalledTimes(2);
  });

  it("makes a very large one smaller, but not under what its print needs", async () => {
    expect(await sizes(8000, 5000, 0.2)).toEqual([5060, 3162, 800, 500]);
    expect(await sizes(8000, 5000, 0.9)).toEqual([7200, 4500, 800, 500]);
    expect(await sizes(8000, 5000, 3)).toEqual([8000, 5000, 800, 500]);
  });
});

describe("cutoutFile", () => {
  const image = { data: new Uint8ClampedArray(4), width: 1, height: 1 };
  beforeEach(() => {
    vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((done) =>
      done(new Blob(["png"])),
    );
  });

  it.each([
    ["logo.jpg", "logo-xoa-nen.png"],
    ["logo v1.2 đẹp", "logo v1.2 đẹp-xoa-nen.png"],
    ["logo-xoa-nen.png", "logo-xoa-nen.png"],
  ])("names the PNG of %s", async (source, name) => {
    const file = await cutoutFile(image, source);
    expect([file.name, file.type]).toEqual([name, "image/png"]);
  });
});
