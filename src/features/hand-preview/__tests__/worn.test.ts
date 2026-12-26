import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  type CanvasTexture,
  CylinderGeometry,
  DirectionalLight,
  Group,
  Mesh,
  MeshPhysicalMaterial,
  type MeshPhysicalMaterialParameters,
  MeshStandardMaterial,
  PlaneGeometry,
  Texture,
  Vector3,
} from "three";
import { describe, expect, it, vi } from "vitest";

import { inOwnSpace, meshesOf } from "../engine/own-space";
import { createShared } from "../engine/paper";
import { holdOf, type Cords, type Model, type Product } from "../engine/things";
import { wear } from "../engine/worn";

import { bag, bowl, box, cup } from "./shop-things";

const dresser = { shared: createShared(), anisotropy: 4 };
const canvasOf = (width: number, height: number) =>
  Object.assign(document.createElement("canvas"), { width, height });
const named = <T extends { name: string }>(one: T, name: string) => Object.assign(one, { name });
const productOf = (model: Partial<Model> & Pick<Model, "root">, more: Partial<Product> = {}) => ({
  name: "Món thử",
  body: box.body,
  build: () => Promise.resolve({ inks: [], free: vi.fn(), ...model }),
  ...more,
});

/** A cord as the shop's models have it: two legs from the mouth up, and a half ellipse between them; or a strap with corners. */
function cordOf({ mouth, loop, apart, gusset }: Cords, side: 1 | -1, strap = false): Mesh {
  const half = apart / 2;
  const [top, points] = [mouth + loop, [] as number[]];
  const spring = strap ? top : top - 1.14 * half;
  for (let y = mouth - 20; y < spring; y += 4) points.push(-half, y, 0, half, y, 0);
  for (let i = 0; i <= 40; i++) {
    const a = (Math.PI * i) / 40;
    const [x, y] = strap ? [1 - i / 20, 0] : [Math.cos(a), Math.sin(a) ** 0.94];
    points.push(half * x, spring + (top - spring) * y, 0);
  }
  // a cord has a thickness of its own round that line
  const around = points.flatMap((_, i) =>
    i % 3 ? [] : [-1.7, 1.7].flatMap((x) => [points[i]! + x, points[i + 1]!, (side * gusset) / 2]),
  );
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(around), 3));
  geometry.setAttribute("normal", new BufferAttribute(new Float32Array(around.length), 3));
  return named(new Mesh(geometry, new MeshStandardMaterial()), `handle:${side}`);
}

describe("how a hand has a thing", () => {
  it("follows from its shape", () => {
    expect(holdOf(cup.body)).toBe("wrap");
    expect(holdOf(bowl.body)).toBe("palm");
    expect(holdOf(box.body)).toBe("palm");
    expect(holdOf(bag.body, bag.cords)).toBe("hang");
    // a bag without cords stands on the palm
    expect(holdOf(bag.body)).toBe("palm");
  });
});

describe("a model in its own space", () => {
  it("has the places of its parts in their points, and no lights", () => {
    const [root, lid] = [new Group(), new Group()];
    const part = new Mesh(new BoxGeometry(2, 2, 2));
    lid.position.set(0, 10, 0);
    lid.rotation.z = Math.PI / 2;
    part.position.set(5, 0, 0);
    root.add(lid.add(part), new DirectionalLight());
    const shared = part.geometry;
    inOwnSpace(root);
    part.geometry.computeBoundingBox();
    const middle = part.geometry.boundingBox!.getCenter(new Vector3());
    expect(middle.distanceTo(new Vector3(0, 15, 0))).toBeLessThan(1e-6);
    expect(part.matrixWorld.elements[13]).toBe(0);
    expect(part.geometry).not.toBe(shared);
    expect(root.children).toEqual([lid]);
  });

  it("still shows the outside of a mirrored part", () => {
    const part = new Mesh(new PlaneGeometry(1, 1));
    part.scale.set(-1, 1, 1);
    inOwnSpace(new Group().add(part));
    const { index } = part.geometry;
    const [a, b, c] = [0, 1, 2].map((i) =>
      new Vector3().fromBufferAttribute(part.geometry.getAttribute("position"), index!.getX(i)),
    ) as [Vector3, Vector3, Vector3];
    const out = b.sub(a).cross(c.sub(a));
    const normal = new Vector3().fromBufferAttribute(part.geometry.getAttribute("normal"), 0);
    expect(out.dot(normal)).toBeGreaterThan(0);
  });
});

describe("a product dressed for the hand", () => {
  /** A cup's wall with a layer of ink of its own over it. */
  const printed = (material: MeshStandardMaterial) => {
    const paper = named(new Mesh(new CylinderGeometry(43, 30, 135, 32, 1, true), material), "wall");
    const layer = new Mesh(paper.geometry.clone(), new MeshStandardMaterial());
    layer.visible = false;
    const art = canvasOf(1024, 512);
    const free = vi.fn();
    return { root: new Group().add(paper, layer), paper, layer, art, free };
  };

  it("has its ink over the paper, with the paper's gloss and relief as fine as there", async () => {
    const relief = new Texture();
    relief.repeat.set(3, 2);
    const model = printed(new MeshStandardMaterial({ roughness: 0.4, normalMap: relief }));
    const { layer, paper, art, root } = model;
    // the layer's picture goes over half the wall only
    const uv = layer.geometry.getAttribute("uv");
    for (let i = 0; i < uv.count; i++) uv.setX(i, 2 * uv.getX(i));
    const worn = await wear(productOf({ root, inks: [{ layer, paper, art }] }), dresser);
    const ink = layer.material as MeshStandardMaterial;
    expect(layer.visible).toBe(true);
    expect(ink).toMatchObject({ transparent: true, depthWrite: false, roughness: 0.4, map: null });
    expect(ink.normalMap!.repeat.x).toBeCloseTo(1.5, 5);
    expect(ink.normalMap!.repeat.y).toBeCloseTo(2, 5);
    expect(worn.thing.hold).toBe("palm");
  });

  it("lets most of the light through where it is of clear plastic, whose raised gleam its ink does not have", async () => {
    const clear = new MeshPhysicalMaterial({ opacity: 0.3, transparent: true, roughness: 0.06 });
    clear.specularColor.setScalar(11);
    const { layer, paper, art, root } = printed(clear);
    const before = meshesOf(root).length;
    const worn = await wear(productOf({ root, inks: [{ layer, paper, art }] }), dresser);
    const ink = layer.material as MeshPhysicalMaterial;
    // the ink is drawn over all of the walls, and only then do they go into the depth
    const [wall] = meshesOf(root).slice(before) as [Mesh];
    expect(layer.renderOrder).toBeGreaterThan(paper.renderOrder);
    expect(layer.renderOrder).toBeLessThan(wall.renderOrder);
    expect(ink.opacity).toBe(1);
    expect(ink.specularColor.r).toBe(1);
    expect(ink.roughness).toBeGreaterThan(0.06);
    expect((paper.material as MeshPhysicalMaterial).specularColor.r).toBe(11);
    expect(worn.solid).toBe(0.3);
  });

  it("is next to nothing but gleam where it is of clear plastic and has no file", async () => {
    /** What is left of a wall of this material: the end of its shader, where light and cover are told. */
    const drawn = async (look: MeshPhysicalMaterialParameters) => {
      const { root, paper } = printed(new MeshPhysicalMaterial(look));
      await wear(productOf({ root }), dresser);
      const shader = {
        uniforms: {},
        vertexShader: "",
        fragmentShader: "#include <opaque_fragment>",
      };
      (paper.material as MeshPhysicalMaterial).onBeforeCompile(shader as never, undefined as never);
      return shader.fragmentShader;
    };
    expect(await drawn({ transparent: true, opacity: 0.3 })).toMatch(/diffuseColor\.a = .*mirrors/);
    // milky plastic, plastic whose file has its gleam in its points' colours, and paper stay as they come
    for (const look of [
      { transparent: true, opacity: 0.6 },
      { transparent: true, opacity: 0.3, vertexColors: true },
      { roughness: 0.8 },
    ])
      expect((await drawn(look)).trim()).toBe("#include <opaque_fragment>");
  });

  it("keeps a layer unseen for which there is no picture", async () => {
    const { layer, root } = printed(new MeshStandardMaterial());
    const worn = await wear(productOf({ root }), dresser);
    expect(layer.visible).toBe(false);
    expect(worn.solid).toBe(1);
  });

  it("paints its ink anew with the design until it is freed", async () => {
    const { layer, paper, art, root, free } = printed(new MeshStandardMaterial());
    let tell: ((art: HTMLCanvasElement) => void) | undefined;
    const onPaint: Product["onPaint"] = (one) => {
      tell = one;
      return () => (tell = undefined);
    };
    const product = productOf({ root, inks: [{ layer, paper, art }], free }, { onPaint });
    const worn = await wear(product, dresser);
    const ink = layer.material as MeshStandardMaterial;
    const uniforms: Record<string, { value: CanvasTexture }> = {};
    const shader = { uniforms, vertexShader: "", fragmentShader: "" };
    ink.onBeforeCompile(shader as never, undefined as never);
    const texture = uniforms.uArt!.value;
    const [before, gone] = [texture.version, vi.fn()];
    texture.addEventListener("dispose", gone);
    tell?.(art);
    expect(texture.version).toBeGreaterThan(before);
    expect(gone).not.toHaveBeenCalled();
    // a sharper picture needs new room on the graphics card
    art.width = 2048;
    tell?.(art);
    expect(gone).toHaveBeenCalledOnce();
    worn.free();
    expect(tell).toBeUndefined();
    expect(free).toHaveBeenCalledOnce();
  });

  it("puts the walls of clear plastic into the depth, after everything else", async () => {
    const clear = new MeshStandardMaterial({ transparent: true, depthWrite: false });
    const { root, paper } = printed(clear);
    const before = meshesOf(root).length;
    await wear(productOf({ root }, { body: cup.body }), dresser);
    const [wall] = meshesOf(root).slice(before) as [Mesh];
    expect(wall.geometry).toBe(paper.geometry);
    expect(wall.renderOrder).toBeGreaterThan(paper.renderOrder);
    expect(wall.material).toMatchObject({ colorWrite: false, depthWrite: true });
  });

  it("hangs by the cords that its model has", async () => {
    const { cords } = bag;
    const root = new Group().add(cordOf(cords, 1), cordOf(cords, -1));
    const { thing, pull } = await wear(productOf({ root }, { body: bag.body }), dresser);
    expect(thing.hold).toBe("hang");
    expect(thing.cords!.mouth).toBe(270);
    for (const key of ["loop", "apart", "gusset"] as const)
      expect(Math.abs(thing.cords![key] - cords[key])).toBeLessThan(3);
    expect(pull).toBeTypeOf("function");
  });

  it("stands on the palm when it has handles of another kind, or one only", async () => {
    const { cords, body } = bag;
    const straps = new Group().add(cordOf(cords, 1, true), cordOf(cords, -1, true));
    const single = new Group().add(cordOf(cords, 1));
    for (const root of [straps, single])
      expect((await wear(productOf({ root }, { body }), dresser)).thing.hold).toBe("palm");
  });
});
