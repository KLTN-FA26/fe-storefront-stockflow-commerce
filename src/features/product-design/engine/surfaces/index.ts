import type {
  CustomizationTemplate,
  PrintArea,
  PrintAreaCode,
  ProductModel,
} from "../template/schema";
import { createBagSurface } from "./bag";
import { createBoxSurface } from "./box";
import { createCupSurface } from "./cup";
import type { ArtworkForm, PrintSurface, SurfaceSet } from "./types";

export { areaFramed, areaFramedSet } from "./area-frame";
export { createBagSurface } from "./bag";
export {
  createCupSurface,
  cupSector,
  isCylindricalCup,
  medianStretch,
  type CupSector,
} from "./cup";
export type {
  ArtworkForm,
  FlatPoint,
  Guide,
  PrintSurface,
  SurfacePoint,
  SurfaceSet,
} from "./types";

function createSurface(model: ProductModel, area: PrintArea, form: ArtworkForm): PrintSurface {
  switch (model.kind) {
    case "parametric-cup":
      return createCupSurface(model, area, form);
    case "parametric-bag":
      return createBagSurface(model, area);
    case "parametric-box":
      return createBoxSurface(area);
    case "gltf":
      throw new Error(`glTF templates are not enabled yet (print area ${area.code})`);
  }
}

/** One print surface per print area, in `printAreas` order. */
export function createSurfaces(
  template: CustomizationTemplate,
  form: ArtworkForm = "FLAT_DEVELOPED",
): SurfaceSet {
  const byCode: Partial<Record<PrintAreaCode, PrintSurface>> = {};
  for (const area of template.printAreas) {
    byCode[area.code] = createSurface(template.model, area, form);
  }
  return { order: template.printAreas.map((area) => area.code), byCode };
}
