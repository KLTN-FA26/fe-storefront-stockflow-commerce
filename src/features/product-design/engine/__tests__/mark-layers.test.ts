import { Group, Mesh, MeshBasicMaterial, PlaneGeometry } from "three";
import { describe, expect, it, vi } from "vitest";

import type { PrintAreaCode } from "../template/schema";
import { MarkLayers } from "../viewer3d/mark-layers";

const printMesh = (code: PrintAreaCode) => {
  const mesh = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial());
  mesh.name = `print:${code}`;
  new Group().add(mesh);
  return { code, mesh };
};
const canvas = () => document.createElement("canvas");
const layersOf = ({ mesh }: { mesh: Mesh }) => mesh.children as Mesh[];

describe("MarkLayers", () => {
  it("lays the marks over their print area and takes them away again", () => {
    const front = printMesh("FRONT");
    const back = printMesh("BACK");
    const marks = new MarkLayers();
    marks.attach([front, back]);

    marks.set("FRONT", canvas());
    expect(layersOf(front)).toHaveLength(1);
    expect(layersOf(front)[0]!.geometry).toBe(front.mesh.geometry);
    expect(layersOf(back)).toHaveLength(0);

    marks.set("FRONT", null);
    expect(layersOf(front)).toHaveLength(0);
  });

  it("repaints the same bitmap in place", () => {
    const front = printMesh("FRONT");
    const marks = new MarkLayers();
    marks.attach([front]);
    const sheet = canvas();
    marks.set("FRONT", sheet);
    const layer = layersOf(front)[0]!;
    const { map } = layer.material as MeshBasicMaterial;
    const { version } = map!;

    marks.set("FRONT", sheet);

    expect(layersOf(front)).toEqual([layer]);
    expect(map!.version).toBeGreaterThan(version);
  });

  it("makes new room on the graphics card for a bitmap of another size, and only then", () => {
    const front = printMesh("FRONT");
    const marks = new MarkLayers();
    marks.attach([front]);
    const sheet = canvas();
    marks.set("FRONT", sheet);
    const { map } = layersOf(front)[0]!.material as MeshBasicMaterial;
    const freed = vi.fn();
    map!.addEventListener("dispose", freed);

    marks.set("FRONT", sheet);
    expect(freed).not.toHaveBeenCalled();

    sheet.width *= 2;
    marks.set("FRONT", sheet);
    marks.set("FRONT", sheet);
    expect(freed).toHaveBeenCalledTimes(1);
  });

  it("goes over to the model that takes the place of another", () => {
    const drawn = printMesh("FRONT");
    const real = printMesh("FRONT");
    const marks = new MarkLayers();
    marks.attach([drawn]);
    marks.set("FRONT", canvas());

    marks.attach([real]);

    expect(layersOf(drawn)).toHaveLength(0);
    expect(layersOf(real)).toHaveLength(1);
  });

  it("is out of a picture of the design, and back after it, even one that fails", () => {
    const front = printMesh("FRONT");
    const marks = new MarkLayers();
    marks.attach([front]);
    marks.set("FRONT", canvas());
    const layer = layersOf(front)[0]!;

    marks.without(() => expect(layer.visible).toBe(false));
    expect(layer.visible).toBe(true);

    expect(() =>
      marks.without(() => {
        throw new Error("no memory left");
      }),
    ).toThrow("no memory left");
    expect(layer.visible).toBe(true);
  });

  it("leaves nothing behind", () => {
    const front = printMesh("FRONT");
    const marks = new MarkLayers();
    marks.attach([front]);
    marks.set("FRONT", canvas());
    marks.dispose();
    expect(layersOf(front)).toHaveLength(0);
  });
});
