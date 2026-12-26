import { BoxGeometry, Group, Mesh, Object3D, type Vector3, type WebGLRenderer } from "three";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Model3dRef } from "../model3d";
import { createSurfaces } from "../surfaces";
import type { BoxModel } from "../template/schema";
import { BOX_FACES, buildBoxGeometry } from "../viewer3d/box-mesh";
import { LID_MS, LID_OPEN_RAD } from "../viewer3d/lid-hinge";
import { ProductViewer, type LidState } from "../viewer3d/product-viewer";
import { bagM, boxM } from "./fixtures";

// Owner decision 2026-12-26: a box in the 3D view opens and shuts its lid.

const model = boxM.model as BoxModel;
const surfaces = createSurfaces(boxM);
const DEG = Math.PI / 180;
const ref: Model3dRef = {
  url: "/models/box.glb",
  surfaces: BOX_FACES.map((code) => ({ printAreaCode: code, meshName: `print:${code}` })),
};

/** A box as its file has it: the lid with its print and a front flap hang under `lid`, on the hinge. */
function boxFile(): Group {
  const geometry = buildBoxGeometry(model, surfaces);
  const root = new Group();
  const lid = new Object3D();
  lid.name = "lid";
  lid.position.set(0, model.heightMm, -model.depthMm / 2);
  root.add(lid);
  root.updateMatrixWorld(true);
  for (const code of BOX_FACES) {
    const mesh = new Mesh(geometry[code]);
    mesh.name = `print:${code}`;
    root.add(mesh);
    if (code === "TOP") lid.attach(mesh);
  }
  const flap = new Mesh(new BoxGeometry(180, 60, 0.5));
  flap.position.set(0, model.heightMm - 30, model.depthMm / 2 - 1);
  root.add(flap);
  lid.attach(flap);
  return root;
}

const viewers: ProductViewer[] = [];

beforeEach(() => {
  // jsdom has no canvas: the contact shadow is left out.
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
});

afterEach(() => {
  for (const viewer of viewers.splice(0)) viewer.dispose();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** The box of the file on show, with frames the test flushes by hand; `lids`: what the viewer said of the lid. */
async function setup({ animate = false, template = boxM } = {}) {
  const queue = new Map<number, FrameRequestCallback>();
  let next = 1;
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    queue.set(next, callback);
    return next++;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => queue.delete(id));
  const flush = (time: number) => {
    const due = [...queue.values()];
    queue.clear();
    for (const callback of due) callback(time);
  };
  const renderer = {
    capabilities: { getMaxAnisotropy: () => 8 },
    setPixelRatio: vi.fn(),
    setSize: vi.fn(),
    render: vi.fn(),
    dispose: vi.fn(),
  } as unknown as WebGLRenderer;
  const canvas = document.createElement("canvas");
  const viewer = new ProductViewer(canvas, {
    createRenderer: () => renderer,
    environment: false,
    animate,
    loadModel3d: () => Promise.resolve(boxFile()),
  });
  viewers.push(viewer);
  const lids: LidState[] = [];
  viewer.on("lid", (state) => lids.push(state));
  viewer.setModel(template, createSurfaces(template), template === boxM ? ref : null);
  await viewer.whenModelReady();
  flush(1000);
  /** How far the lid is up, in degrees; its axis is the hinge. */
  const lidUp = () => {
    const lid = viewer["model"]?.getObjectByName("lid");
    return lid ? -lid.rotation.x / DEG : Number.NaN;
  };
  const target = (): Vector3 => viewer["controls"].target;
  return { viewer, canvas, lids, flush, lidUp, target, view: () => viewer["rig"].view() };
}

const OPEN = LID_OPEN_RAD / DEG;

describe("the lid of a box in the 3D view", () => {
  it("is there once the file is in, and never on a bag", async () => {
    const box = await setup();
    expect(box.lids).toEqual([
      { present: false, open: false },
      { present: true, open: false },
    ]);
    const bag = await setup({ template: bagM });
    expect(bag.lids).toEqual([{ present: false, open: false }]);
    bag.viewer.setLid(true);
    expect(bag.lids).toHaveLength(1);
  });

  it("opens, all that is printed on it going along, and the whole open box in view; then shuts as before", async () => {
    const { viewer, lids, lidUp, target } = await setup();
    const [shutTarget, print] = [target().clone(), viewer["printMeshes"][0]!];
    expect(print.code).toBe("TOP");

    viewer.setLid(true);
    expect(lids.at(-1)).toEqual({ present: true, open: true });
    expect(lidUp()).toBeCloseTo(OPEN);
    expect(print.mesh.parent?.name).toBe("lid");
    // The middle of what is framed went up and back with the lid.
    expect(target().y).toBeGreaterThan(shutTarget.y + 40);
    expect(target().z).toBeLessThan(shutTarget.z);

    viewer.setLid(false);
    expect(lids.at(-1)).toEqual({ present: true, open: false });
    expect(lidUp()).toBeCloseTo(0);
    expect(target().distanceTo(shutTarget)).toBeCloseTo(0);
  });

  it("goes up over several frames when motion is welcome, and on while the customer turns the box", async () => {
    const { viewer, flush, lidUp, target } = await setup({ animate: true });
    const shutHeight = target().y;
    viewer.setLid(true);
    expect(lidUp()).toBeCloseTo(0);
    flush(2000);
    flush(2000 + LID_MS / 2);
    expect(lidUp()).toBeCloseTo(OPEN / 2);
    const halfway = target().y;
    expect(halfway).toBeGreaterThan(shutHeight);

    viewer["controls"].dispatchEvent({ type: "start" });
    const held = viewer["rig"].view();
    flush(2000 + LID_MS);
    expect(lidUp()).toBeCloseTo(OPEN);
    expect(target().y).toBeGreaterThan(halfway);
    expect(viewer["rig"].view().elevation).toBeCloseTo(held.elevation);
  });

  it("is looked at shut: facing the lid's print, the home view and a picture close it", async () => {
    const { viewer, canvas, lidUp, view } = await setup();
    viewer.setLid(true);
    viewer.focusSurface("TOP");
    expect(lidUp()).toBeCloseTo(0);
    expect(view().elevation).toBeGreaterThan(60 * DEG);

    viewer.setLid(true);
    viewer.focusSurface("FRONT");
    expect(lidUp()).toBeCloseTo(OPEN);

    canvas.toBlob = (callback) => callback(new Blob(["png"], { type: "image/png" }));
    viewer.resetView();
    await viewer.screenshot({ width: 64, height: 64 });
    expect(lidUp()).toBeCloseTo(0);
  });
});

describe("looking at a box", () => {
  it("starts high enough to see the lid, faces the walls lower and the base from below", async () => {
    const { viewer, view } = await setup();
    const home = view().elevation;
    expect(home).toBeGreaterThan(30 * DEG);
    viewer.focusSurface("LEFT");
    expect(view().azimuth).toBeCloseTo(-Math.PI / 2);
    expect(view().elevation).toBeLessThan(25 * DEG);
    viewer.focusSurface("BOTTOM");
    expect(view().azimuth).toBeCloseTo(0);
    expect(view().elevation).toBeLessThan(-55 * DEG);
    viewer.resetView();
    expect(view().elevation).toBeCloseTo(home);
  });

  it("lets the customer look from almost straight above and below, a bag from less", async () => {
    const box = await setup();
    const bag = await setup({ template: bagM });
    const limits = ({ viewer }: typeof box) => viewer["controls"];
    expect(limits(box).minPolarAngle).toBeLessThan(limits(bag).minPolarAngle);
    expect(limits(box).maxPolarAngle).toBeGreaterThan(limits(bag).maxPolarAngle);
  });
});
