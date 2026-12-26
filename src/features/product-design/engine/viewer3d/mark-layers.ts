import { CanvasTexture, LinearFilter, Mesh, MeshBasicMaterial, SRGBColorSpace } from "three";

import type { PrintAreaCode } from "../template/schema";
import type { PrintMesh } from "./scene-parts";

/** Nearer than the artwork's own layer (`materials.ts`), which lies on the same surface. */
const OVER_ARTWORK = {
  polygonOffset: true,
  polygonOffsetFactor: -2,
  polygonOffsetUnits: -2,
} as const;

/** `width` × `height`: the bitmap as it was sent last. */
type Mark = {
  material: MeshBasicMaterial;
  texture: CanvasTexture;
  layers: Mesh[];
  width: number;
  height: number;
};
type Target = Pick<PrintMesh, "code" | "mesh">;

/**
 * The lines a customer works with on the product itself (what is selected, where a new thing would land): over each
 * print area one more see-through layer, painted in the area's flat coordinates as its artwork is. They keep their
 * colours whatever the light, and are no part of a picture of the design (`without`).
 */
export class MarkLayers {
  private readonly marks = new Map<PrintAreaCode, Mark>();
  private targets: readonly Target[] = [];

  /** A model takes the place of another: what is marked is now marked on it. */
  attach(targets: readonly Target[]): void {
    this.targets = targets;
    for (const [code, mark] of this.marks) this.lay(code, mark);
  }

  /** Shows `source` over the print area `code`, or repaints it in place; `null` takes its marks away. */
  set(code: PrintAreaCode, source: HTMLCanvasElement | null): void {
    const shown = this.marks.get(code);
    if (source && shown?.texture.image === source) {
      const { width, height } = source;
      // Another size needs new room on the graphics card; the same size only has its pixels sent again.
      if (shown.width !== width || shown.height !== height) shown.texture.dispose();
      shown.width = width;
      shown.height = height;
      shown.texture.needsUpdate = true;
      return;
    }
    if (shown) this.remove(code, shown);
    if (!source) return;
    const texture = new CanvasTexture(source);
    texture.colorSpace = SRGBColorSpace;
    // Thin lines, repainted for every size they are seen at: smaller copies would only blur them.
    texture.generateMipmaps = false;
    texture.minFilter = LinearFilter;
    const material = new MeshBasicMaterial({
      map: texture,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      ...OVER_ARTWORK,
    });
    const { width, height } = source;
    const mark: Mark = { material, texture, layers: [], width, height };
    this.marks.set(code, mark);
    this.lay(code, mark);
  }

  /** Runs `draw` with every mark out of sight. */
  without(draw: () => void): void {
    const layers = [...this.marks.values()].flatMap((mark) => mark.layers);
    for (const layer of layers) layer.visible = false;
    try {
      draw();
    } finally {
      for (const layer of layers) layer.visible = true;
    }
  }

  dispose(): void {
    for (const [code, mark] of [...this.marks]) this.remove(code, mark);
    this.targets = [];
  }

  private lay(code: PrintAreaCode, mark: Mark): void {
    for (const layer of mark.layers) layer.removeFromParent();
    mark.layers = this.targets
      .filter((target) => target.code === code)
      .map(({ mesh }) => {
        const layer = new Mesh(mesh.geometry, mark.material);
        layer.name = `${mesh.name}-marks`;
        layer.renderOrder = 1;
        // A child of the print layer: it moves with it (a lid) and shows once the artwork does.
        mesh.add(layer);
        return layer;
      });
  }

  private remove(code: PrintAreaCode, mark: Mark): void {
    for (const layer of mark.layers) layer.removeFromParent();
    mark.material.dispose();
    mark.texture.dispose();
    this.marks.delete(code);
  }
}
