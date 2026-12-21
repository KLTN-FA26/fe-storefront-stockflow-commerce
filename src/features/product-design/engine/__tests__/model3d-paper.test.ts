import { Group, Mesh, MeshStandardMaterial, BoxGeometry } from "three";
import { describe, expect, it } from "vitest";

import { paperColours } from "../model3d/paper";

// SF-05: the 2D editor reads the stock's colour off each print mesh's own material in the `.glb`.

const mesh = (name: string, material: MeshStandardMaterial) => {
  const m = new Mesh(new BoxGeometry(1, 1, 1), material);
  m.name = name;
  return m;
};

describe("paperColours", () => {
  it("answers each print mesh's material colour, in sRGB hex, by print area", () => {
    const root = new Group();
    root.add(mesh("print:FRONT", new MeshStandardMaterial({ color: "#b4875a" })));
    root.add(mesh("print:BACK", new MeshStandardMaterial({ color: "#b4875a" })));
    root.add(mesh("handle", new MeshStandardMaterial({ color: "#000000" })));
    expect(paperColours(root)).toEqual({ FRONT: "#b4875a", BACK: "#b4875a" });
  });

  it("leaves out a see-through stock: clear PET has no colour of its own", () => {
    const root = new Group();
    root.add(
      mesh(
        "print:BODY",
        new MeshStandardMaterial({ color: "#ffffff", transparent: true, opacity: 0.3 }),
      ),
    );
    expect(paperColours(root)).toEqual({});
  });
});
