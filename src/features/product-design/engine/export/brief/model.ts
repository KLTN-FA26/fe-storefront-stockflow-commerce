import type { DesignDocument, Hex } from "../../document/schema";
import { elementOutline, type ElementSizer } from "../../geometry/element";
import type { PointMm } from "../../geometry/types";
import type { PreflightLevel, PreflightReport } from "../../preflight/types";
import type { FontRegistry } from "../../render/fonts";
import type { PrintSurface, SurfaceSet } from "../../surfaces/types";
import type { CustomizationTemplate, PrintArea } from "../../template/schema";
import { pathBounds } from "../pdf-path";
import { backgroundOf, describe } from "./describe";
import { artworkFormOf, dimensionsOf } from "./facts";

/** One printed element as the producer reads it: what it is, where, how big and in which colours. */
export type BriefElement = {
  /** 1-based on its print area, as the print file's layers number it. */
  number: number;
  kind: string;
  content: string;
  /** From the rim (a cup) or the print area's top edge, to the element's centre, in mm. */
  fromTopMm: number;
  /** From the centre line (the cup's front, the face's middle) to the element's centre; − is left. */
  acrossMm: number;
  widthMm: number;
  heightMm: number;
  rotationDeg: number;
  colors: Hex[];
  font?: string;
  warnings: string[];
  /** The element's outline in the area's flat mm, and its centre there. */
  outline: PointMm[];
  centre: PointMm;
};

export type BriefArea = {
  code: string;
  name: string;
  surface: PrintSurface;
  /** The print area's size: the design file's page for it. */
  areaMm: { width: number; height: number };
  /** "miệng ly" or "mép trên vùng in": what `fromTopMm` is measured from. */
  topLabel: string;
  /** "giữa mặt trước" or "giữa <area>": what `acrossMm` is measured from. */
  centreLabel: string;
  background: string;
  elements: BriefElement[];
};

export type BriefColor = { hex: Hex; uses: string[] };
export type BriefIssue = { level: PreflightLevel; where: string; message: string };

/** The design brief: what the producer prepresses from, beside the print file. */
export type DesignBrief = {
  title: string;
  product: string;
  templateCode: string;
  sku: string;
  material: string;
  dimensions: string;
  /** The print method and layout the customer chose ("In lụa · Một mặt"); null for a design with no print choice. */
  printChoice: string | null;
  /** How a tapered cup's wall is laid out in the print file, for the producer to bend it right; null otherwise. */
  artworkForm: string | null;
  version: number;
  exportedAt: string;
  checksum: string;
  areas: BriefArea[];
  colors: BriefColor[];
  issues: BriefIssue[];
};

/** The `u` of the centre line: the cup's front (where the sector's upright is 0), a face's middle. */
function centreU(surface: PrintSurface): number {
  if (surface.kind === "sector") {
    // `upright` grows linearly with `u`: two samples give the `u` where it is 0.
    const [a, b] = [surface.toFlat(0, 0).uprightRad, surface.toFlat(1, 0).uprightRad];
    return -a / (b - a);
  }
  return (surface.uRange[0] + surface.uRange[1]) / 2;
}

/**
 * The brief of a design: per print area, every printed element (hidden ones are not printed) with
 * its centre measured the way a shop measures it (from the rim or top edge, across from the centre
 * line), its size, rotation, colours and font; the colours and where each is used; the checks the
 * customer accepted. Pure: the studio draws it (`drawBriefPage`) and the PDF is its pages.
 */
export function buildDesignBrief(input: {
  title: string;
  template: CustomizationTemplate;
  surfaces: SurfaceSet;
  document: DesignDocument;
  report: PreflightReport;
  sizer: ElementSizer;
  fonts: FontRegistry;
  version: number;
  exportedAt: string;
  checksum: string;
  /** "In lụa · Một mặt": the chosen print option, as the customer read it; absent with no print choice. */
  printChoice?: string;
}): DesignBrief {
  const { template, surfaces, document, report, sizer, fonts } = input;
  const cup = template.model.kind === "parametric-cup" ? template.model : null;
  // The stock as the brief names it - a description only, no printing advice (kltn-docs 12 §3, 2026-12-02): its name
  // from the BE's print materials, else its code.
  const material =
    template.stock?.name ?? (template.model.kind === "gltf" ? null : template.model.material);
  const colors = new Map<Hex, Set<string>>();
  const use = (hex: Hex, where: string) =>
    colors.set(hex, (colors.get(hex) ?? new Set()).add(where));
  const where = new Map<string, string>();

  const areas = template.printAreas.flatMap((area: PrintArea): BriefArea[] => {
    const surface = surfaces.byCode[area.code];
    if (!surface) return [];
    const content = document.surfaces[area.code];
    const u0 = centreU(surface);
    const top = cup ? 0 : surface.vRange[0];
    const background = content?.background;
    if (background?.kind === "color") use(background.color, `Nền · ${area.name}`);
    if (background?.kind === "pattern")
      for (const c of background.colors) use(c, `Nền · ${area.name}`);

    const elements = (content?.elements ?? [])
      .filter((el) => !el.hidden)
      .map((el, i): BriefElement => {
        const number = i + 1;
        const box = sizer(el);
        const { u, v, rotationDeg, scale } = el.placement;
        const info = describe(el, fonts);
        for (const hex of info.colors) use(hex, `${number} · ${info.kind} · ${area.name}`);
        where.set(el.id, `${number} · ${info.kind} · ${area.name}`);
        const at = surface.toFlat(u, v);
        return {
          number,
          kind: info.kind,
          content: info.content,
          fromTopMm: v - top,
          acrossMm: u - u0,
          widthMm: box.width * scale,
          heightMm: box.height * scale,
          rotationDeg,
          colors: [...new Set(info.colors)],
          ...(info.font ? { font: info.font } : {}),
          warnings: report.issues.filter((x) => x.elementId === el.id).map((x) => x.message),
          outline: elementOutline(el, surface, box),
          centre: { x: at.x, y: at.y },
        };
      });
    const box = pathBounds(surface.outline());
    return [
      {
        code: area.code,
        name: area.name,
        surface,
        areaMm: { width: box.width, height: box.height },
        topLabel: cup ? "miệng ly" : "mép trên vùng in",
        centreLabel: cup ? "giữa mặt trước" : `giữa ${area.name.toLocaleLowerCase("vi")}`,
        background: backgroundOf(content, document.library),
        elements,
      },
    ];
  });

  const areaName = new Map(template.printAreas.map((a) => [a.code, a.name]));
  return {
    title: input.title,
    product: template.name,
    templateCode: template.code,
    sku: template.sku,
    material: material ?? "Theo mẫu",
    dimensions: dimensionsOf(template),
    printChoice: input.printChoice ?? null,
    artworkForm: artworkFormOf(template, areas[0]?.surface),
    version: input.version,
    exportedAt: input.exportedAt,
    checksum: input.checksum,
    areas,
    colors: [...colors].map(([hex, uses]) => ({ hex, uses: [...uses] })),
    issues: report.issues.map((issue) => ({
      level: issue.level,
      where:
        (issue.elementId && where.get(issue.elementId)) ||
        (issue.surfaceCode && areaName.get(issue.surfaceCode)) ||
        "Toàn thiết kế",
      message: issue.message,
    })),
  };
}
