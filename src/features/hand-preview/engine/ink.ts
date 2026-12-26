import {
  type BufferGeometry,
  CanvasTexture,
  FrontSide,
  type Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  RepeatWrapping,
  type Texture,
  Vector2,
  Vector3,
} from "three";

import { inkLeft, inRoom, type Look, type Shared } from "./paper";

import type { Body } from "./grip";

/** The ink of a design: a layer that lies on the paper, with the paper's own relief and gloss. */

/** How much of the ink takes the paper's own tone, so a print is not whiter than what it is printed on. */
const PAPER_THROUGH = 0.12;
/** Ink on the smoothest plastic is no mirror. */
const LEAST_ROUGH = 0.3;
/**
 * The ink lies on the very surface that it covers and is drawn over it. The depth here has 24 good bits, of which the same
 * place on two meshes may differ in the last few.
 */
const OVER_PAPER = {
  polygonOffset: true,
  polygonOffsetFactor: -1,
  polygonOffsetUnits: -64,
} as const;

/** The look of ink from this picture on paper of this tone. */
const inked = (art: Texture, sheet: Vector3, folded: Body | undefined): Look => ({
  name: "ink",
  uniforms: { uArt: { value: art }, uSheet: { value: sheet } },
  vertex: { head: "varying vec2 vArt;", body: "vArt = uv;" },
  fragment: {
    head: "varying vec2 vArt;\nuniform sampler2D uArt;\nuniform vec3 uSheet;",
    // the picture comes as it is drawn, its colours already weighed with how much ink there is: so no dark line is mixed in
    // where the ink ends
    colour: /* glsl */ `
      vec4 laid = texture2D(uArt, vArt);
      vec4 ink = sRGBTransferEOTF(vec4(laid.rgb / max(laid.a, 1e-3), 1.0));
      diffuseColor = vec4(ink.rgb * mix(vec3(1.0), uSheet, ${PAPER_THROUGH}), laid.a * ${inkLeft(folded)});
    `,
  },
});

/** Sets a painted picture up as ink: its colours as they are drawn, sharp at a slant. */
export function asInk(art: HTMLCanvasElement, anisotropy: number): CanvasTexture {
  const texture = new CanvasTexture(art);
  texture.premultiplyAlpha = true;
  texture.anisotropy = anisotropy;
  return texture;
}

/** How many millimetres of a surface its uv crosses in one step, both ways: the mean over it, by area. */
function spanOf(geometry: BufferGeometry): Vector2 | undefined {
  const { position, uv } = geometry.attributes;
  if (!position || !uv) return undefined;
  const index = geometry.index;
  const count = index?.count ?? position.count;
  const sum = new Vector3();
  const [a, b, c, along, up] = Array.from({ length: 5 }, () => new Vector3()) as [
    Vector3,
    Vector3,
    Vector3,
    Vector3,
    Vector3,
  ];
  const [from, right, over] = [new Vector2(), new Vector2(), new Vector2()];
  for (let i = 0; i + 2 < count; i += 3) {
    const [p, q, r] = [i, i + 1, i + 2].map((k) => index?.getX(k) ?? k) as [number, number, number];
    a.fromBufferAttribute(position, p);
    b.fromBufferAttribute(position, q).sub(a);
    c.fromBufferAttribute(position, r).sub(a);
    from.set(uv.getX(p), uv.getY(p));
    right.set(uv.getX(q), uv.getY(q)).sub(from);
    over.set(uv.getX(r), uv.getY(r)).sub(from);
    const turn = right.cross(over);
    if (Math.abs(turn) < 1e-9) continue;
    along.copy(b).multiplyScalar(over.y).addScaledVector(c, -right.y).divideScalar(turn);
    up.copy(c).multiplyScalar(right.x).addScaledVector(b, -over.x).divideScalar(turn);
    const area = b.cross(c).length();
    sum.add(new Vector3(along.length(), up.length(), 1).multiplyScalar(area));
  }
  return sum.z > 0 ? new Vector2(sum.x / sum.z, sum.y / sum.z) : undefined;
}

/** The paper's relief for a layer with a uv of its own: as fine there, in millimetres, as on the paper. */
function reliefOn(layer: Mesh, paper: Mesh, relief: Texture | null): Texture | null {
  const [mine, its] = [spanOf(layer.geometry), spanOf(paper.geometry)];
  if (!relief || !mine || !its) return null;
  const made = relief.clone();
  made.channel = 0;
  made.wrapS = made.wrapT = RepeatWrapping;
  made.repeat.set((relief.repeat.x * mine.x) / its.x, (relief.repeat.y * mine.y) / its.y);
  made.needsUpdate = true;
  return made;
}

/** What a layer of ink is drawn with, and how that is freed. The picture stays the caller's. */
export function inkOn(
  layer: Mesh,
  paper: Mesh | undefined,
  art: Texture,
  shared: Shared,
  folded: Body | undefined,
) {
  const sheet = [paper?.material].flat()[0];
  const own = sheet instanceof MeshStandardMaterial ? sheet : new MeshStandardMaterial();
  const most = Math.max(own.color.r, own.color.g, own.color.b, 1e-3);
  const tone = new Vector3(own.color.r, own.color.g, own.color.b).divideScalar(most);
  const material = inRoom(own, shared, folded, inked(art, tone, folded));
  material.setValues({ map: null, vertexColors: false, opacity: 1, transparent: true });
  material.setValues({ depthWrite: false, side: FrontSide, ...OVER_PAPER });
  material.roughness = Math.max(own.roughness, LEAST_ROUGH);
  // clear plastic has its gleam raised to be seen in spite of how little there is of it: on ink that would be a white veil
  if (material instanceof MeshPhysicalMaterial) material.specularColor.setScalar(1);
  const relief = paper ? reliefOn(layer, paper, own.normalMap) : null;
  material.normalMap = relief;
  return {
    material,
    dispose() {
      material.dispose();
      relief?.dispose();
    },
  };
}
