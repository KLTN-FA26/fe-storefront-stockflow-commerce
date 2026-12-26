// @vitest-environment node
import { readFileSync } from "node:fs";
import path from "node:path";

import { Box3, Vector3 } from "three";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { resetGlbCacheForTests } from "../model3d/load";
import { createSurfaces } from "../surfaces";
import type { CupModel } from "../template/schema";
import { buildProductCopy, type ProductCopySource } from "../viewer3d/product-copy";
import { cup12oz } from "./fixtures";

const SAMPLE = path.resolve(process.cwd(), "public/models/sample-cup-12oz.glb");
const art = { width: 2048, height: 1024 } as HTMLCanvasElement;
const file = {
  url: "/models/sample-cup-12oz.glb",
  surfaces: [{ printAreaCode: "BODY" as const, meshName: "print:BODY" }],
};
const cup = (more: Partial<ProductCopySource> = {}) =>
  buildProductCopy({
    model: cup12oz.model as CupModel,
    surfaces: createSurfaces(cup12oz),
    model3d: null,
    artOf: () => art,
    around: 0.5,
    ...more,
  });

/** What the product's own file answers. */
const serve = (answer: () => Promise<unknown>) => vi.stubGlobal("fetch", vi.fn(answer));

beforeEach(() => resetGlbCacheForTests());
afterEach(() => {
  resetGlbCacheForTests();
  vi.unstubAllGlobals();
});

describe("a copy of the product for another scene", () => {
  it("stands on its foot, in millimetres, with the artwork over the paper it is printed on", async () => {
    const { root, inks } = await cup();

    root.updateMatrixWorld(true);
    const { min, max } = new Box3().setFromObject(root);
    expect(min.y).toBeCloseTo(0, 1);
    // its rim is a roll of 3 mm round the upper edge
    expect(max.y).toBeCloseTo(111.5, 1);
    expect(inks).toEqual([{ layer: expect.anything(), paper: expect.anything(), art }]);
    expect(inks[0]!.paper).toBe(root.getObjectByName("body"));
    expect(inks[0]!.layer).not.toBe(inks[0]!.paper);
  });

  it("has no ink where nothing was painted yet", async () => {
    expect((await cup({ artOf: () => undefined })).inks).toEqual([]);
  });

  it.each([0.5, 0.25])("shows the side of the home view, %s of the way round", async (around) => {
    const { root } = await cup({ around });

    // where `cup-mesh.ts` has that part of the band
    const angle = 2 * Math.PI * around;
    const side = new Vector3(-Math.sin(angle), 0, -Math.cos(angle)).applyEuler(root.rotation);
    expect(side.distanceTo(new Vector3(0, 0, 1))).toBeLessThan(1e-6);
  });

  it("is made of the product's own file, whose mesh may carry its name on a parent", async () => {
    const bytes = readFileSync(SAMPLE);
    serve(async () => ({
      ok: true,
      status: 200,
      arrayBuffer: async () =>
        bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    }));

    const { root, inks } = await cup({ model3d: file });

    expect(inks[0]!.paper).toBe(root.getObjectByName("printBODY"));
  });

  it("falls back to the model of its figures when the file cannot be read", async () => {
    serve(() => Promise.reject(new TypeError("offline")));

    const { root, inks } = await cup({ model3d: file });

    expect(inks[0]!.paper).toBe(root.getObjectByName("body"));
  });

  it("frees what it is made of", async () => {
    const { inks, free } = await cup();
    const gone = vi.fn();
    inks[0]!.paper!.geometry.addEventListener("dispose", gone);

    free();

    expect(gone).toHaveBeenCalled();
  });
});
