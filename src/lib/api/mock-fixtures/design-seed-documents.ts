/** The drawings of the seeded designs (`design-seed.ts`, `design-seed-projects.ts`): a name on a cup or a bag. */

import type {
  DesignDocument,
  SurfaceContent,
  TextElement,
} from "@/features/product-design/engine/document/schema";

import { MOCK_PRINT_CONFIGS } from "./design-print-configs";

export const seedText = (
  id: string,
  content: string,
  at: { u: number; v: number },
): TextElement => ({
  id,
  type: "text",
  name: content,
  hidden: false,
  locked: false,
  opacity: 1,
  placement: { ...at, rotationDeg: 0, scale: 1 },
  content,
  fontCode: "be-vietnam-pro",
  sizePt: 24,
  color: "#3B2A1E",
  align: "center",
  bold: true,
  italic: false,
  letterSpacingEm: 0,
  lineHeight: 1.2,
});

export const blankSurface = (): SurfaceContent => ({ background: { kind: "none" }, elements: [] });

/**
 * The seed's designs are printed with the mock's one print option (FE-02 §A4: document v2); their colours join the
 * ink list when the studio saves (`normalizeInks`).
 */
const SEED_PRINT = { methodCode: "SCREEN", layout: "ONE_SIDE", underbase: false, inks: [] };

const templateCodeOf = (sku: string) => MOCK_PRINT_CONFIGS[sku]!.template.code;

export function cupDocument(sku: string, body: SurfaceContent): DesignDocument {
  // Texts and images on the cup bend along its body, as the studio places them.
  const elements = body.elements.map((el) => (el.type === "drawing" ? el : { ...el, wrap: true }));
  return {
    schemaVersion: 2,
    templateCode: templateCodeOf(sku),
    sku,
    print: SEED_PRINT,
    surfaces: { BODY: { ...body, elements } },
  };
}

export const bagDocument = (sku: string, front: SurfaceContent): DesignDocument => ({
  schemaVersion: 2,
  print: SEED_PRINT,
  templateCode: templateCodeOf(sku),
  sku,
  surfaces: { FRONT: front, BACK: blankSurface(), LEFT: blankSurface(), RIGHT: blankSurface() },
});

/** A design that says one name: enough for the studio to open it. */
export function namedDocument(sku: string, elementId: string, name: string): DesignDocument {
  const { model, printAreas } = MOCK_PRINT_CONFIGS[sku]!.template;
  const area = printAreas[0]!;
  const face: SurfaceContent = {
    background: { kind: "none" },
    elements: [seedText(elementId, name, { u: area.widthMm / 2, v: area.heightMm / 2 })],
  };
  return model.kind === "parametric-bag" ? bagDocument(sku, face) : cupDocument(sku, face);
}
