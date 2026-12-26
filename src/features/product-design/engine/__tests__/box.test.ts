// @vitest-environment node
import { Group, Mesh, Object3D, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import type { Model3dRef } from "../model3d";
import { printGeometry } from "../model3d/print-uv";
import { buildGlbScene } from "../model3d/scene";
import { createSurfaces } from "../surfaces";
import { netOf } from "../surfaces/net";
import { customizationTemplateSchema, type BoxModel } from "../template/schema";
import { BOX_FACES, buildBoxGeometry } from "../viewer3d/box-mesh";
import { buildModelScene } from "../viewer3d/scene-parts";
import { bagM, boxM, cup12oz } from "./fixtures";

// Owner decision 2026-12-26: a box prints on its lid, its base and its four walls.

const model = boxM.model as BoxModel;
const surfaces = createSurfaces(boxM);
const faces = buildBoxGeometry(model, surfaces);

const BOX_REF: Model3dRef = {
  url: "/models/box.glb",
  surfaces: BOX_FACES.map((code) => ({ printAreaCode: code, meshName: `print:${code}` })),
};

/** The box as a file has it: the lid's print hangs under the node `lid`, which stands on the hinge. */
function boxFile(): Group {
  const root = new Group();
  const lid = new Object3D();
  lid.name = "lid";
  lid.position.set(0, model.heightMm, -model.depthMm / 2);
  root.add(lid);
  root.updateMatrixWorld(true);
  for (const code of BOX_FACES) {
    const mesh = new Mesh(faces[code].clone());
    mesh.name = `print:${code}`;
    root.add(mesh);
    if (code === "TOP") lid.attach(mesh);
  }
  root.updateMatrixWorld(true);
  return root;
}

describe("a box template", () => {
  it("has six flat faces, each as large as the wall, the lid or the base it covers", () => {
    expect(customizationTemplateSchema.safeParse(boxM).success).toBe(true);
    expect(
      surfaces.order.map((code) => {
        const { width, height } = surfaces.byCode[code]!.flatBounds;
        return [code, width, height];
      }),
    ).toEqual([
      ["TOP", 200, 150],
      ["FRONT", 200, 80],
      ["BACK", 200, 80],
      ["LEFT", 150, 80],
      ["RIGHT", 150, 80],
      ["BOTTOM", 200, 150],
    ]);
  });

  it("refuses a face that is not flat", () => {
    const [top, ...rest] = boxM.printAreas;
    const bent = { ...top!, shape: cup12oz.printAreas[0]!.shape };
    expect(
      customizationTemplateSchema.safeParse({ ...boxM, printAreas: [bent, ...rest] }).success,
    ).toBe(false);
  });
});

describe("the box drawn from its figures", () => {
  it("puts the artwork where the faces of a file get it", () => {
    for (const code of BOX_FACES) {
      const drawn = faces[code];
      const mapped = printGeometry(
        new Mesh(drawn),
        { code, surface: surfaces.byCode[code]! },
        model,
      );
      const [at, uv] = [mapped.getAttribute("position"), mapped.getAttribute("uv")];
      for (let i = 0; i < at.count; i++) {
        const corner = [0, 1, 2, 3].find((k) =>
          new Vector3()
            .fromBufferAttribute(drawn.getAttribute("position"), k)
            .equals(new Vector3().fromBufferAttribute(at, i)),
        )!;
        const own = drawn.getAttribute("uv");
        expect(own.getX(corner), code).toBeCloseTo(uv.getX(i), 6);
        expect(own.getY(corner), code).toBeCloseTo(uv.getY(i), 6);
      }
    }
  });

  it("stays shut: the lid that opens is only in the file", () => {
    const { printMeshes, lid } = buildModelScene(model, surfaces);
    expect(printMeshes.map(({ code }) => code)).toEqual([...BOX_FACES]);
    expect(lid).toBeNull();
  });
});

describe("the box of a file", () => {
  it("hangs the lid's print on the lid, in its place, and no other", () => {
    const { lid, printMeshes } = buildGlbScene(boxFile(), BOX_REF, model, surfaces);
    const under = printMeshes.filter(({ mesh }) => mesh.parent === lid).map(({ code }) => code);
    expect(under).toEqual(["TOP"]);
    const top = printMeshes.find(({ code }) => code === "TOP")!.mesh;
    top.geometry.computeBoundingBox();
    const box = top.geometry.boundingBox!.applyMatrix4(top.matrixWorld);
    expect(box.min.toArray()).toEqual([-100, 80, -75]);
    expect(box.max.toArray()).toEqual([100, 80, 75]);
  });

  it("has nothing to open where the file has no lid", () => {
    const root = boxFile();
    const lid = root.getObjectByName("lid")!;
    root.attach(lid.children[0]!);
    lid.removeFromParent();
    expect(buildGlbScene(root, BOX_REF, model, surfaces).lid).toBeNull();
  });
});

describe("netOf", () => {
  const sizesOf = (template: typeof boxM) => {
    const set = createSurfaces(template);
    return set.order.map((code) => ({ code, ...set.byCode[code]!.flatBounds }));
  };

  /** The corners of a face on the box, by its share across and down it, as in `CORNERS` of the box mesh. */
  const onBox = (code: (typeof BOX_FACES)[number], s: number, t: number) => {
    const at = faces[code].getAttribute("position");
    return new Vector3().fromBufferAttribute(at, s * 2 + t).toArray();
  };

  it("lays the box out so that faces that touch there touch here, corner to corner", () => {
    const sizes = sizesOf(boxM);
    const net = netOf("parametric-box", sizes);
    expect([net.width, net.height]).toEqual([80 + 200 + 80, 80 + 150 + 80 + 150]);
    /** Every corner of a face by where it lies in the net. */
    const corners = net.places.flatMap(({ code, x, y, quarters }) => {
      const { width, height } = sizes.find((size) => size.code === code)!;
      const turn = (quarters * Math.PI) / 2;
      return [0, 1].flatMap((s) =>
        [0, 1].map((t) => {
          const [dx, dy] = [(s - 0.5) * width, (t - 0.5) * height];
          return {
            code,
            net: [
              Math.round(x + dx * Math.cos(turn) - dy * Math.sin(turn)),
              Math.round(y + dx * Math.sin(turn) + dy * Math.cos(turn)),
            ].join(),
            box: onBox(code as (typeof BOX_FACES)[number], s, t).join(),
          };
        }),
      );
    });
    const meeting = corners.flatMap((a) =>
      corners.filter((b) => a.code < b.code && a.net === b.net).map((b) => [a, b] as const),
    );
    // Five edges are kept together, two corners each, and at each corner of the lid its two walls meet as well.
    expect(meeting).toHaveLength(14);
    expect(meeting.filter(([a, b]) => a.box !== b.box)).toEqual([]);
  });

  it("lays a bag out in the order its faces come round it, a cup as its one wall", () => {
    const bag = netOf("parametric-bag", sizesOf(bagM), 10);
    expect(bag.places.map(({ code }) => code)).toEqual(["FRONT", "RIGHT", "BACK", "LEFT"]);
    expect(bag.width).toBe(260 + 120 + 260 + 120 + 3 * 10);
    expect(bag.places.every(({ quarters }) => quarters === 0)).toBe(true);
    const [wall] = netOf("parametric-cup", sizesOf(cup12oz)).places;
    expect(wall?.code).toBe("BODY");
  });
});
