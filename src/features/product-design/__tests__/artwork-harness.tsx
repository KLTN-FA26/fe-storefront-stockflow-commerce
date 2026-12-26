import { screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { vi } from "vitest";

import { TooltipProvider } from "@/components/ui/tooltip";
import { artworkOf } from "@/lib/api/mock-fixtures/design-artwork";
import { MOCK_PRINT_OPTIONS } from "@/lib/api/mock-fixtures/design-print-options";
import { renderWithProviders } from "@/test/render";

import { inkPlan } from "../components/studio/one-ink-design-actions";
import { OneInkFiles } from "../components/studio/one-ink-files";
import { StudioProvider, type StudioServices } from "../components/studio/studio-context";
import {
  createEditor,
  createSurfaces,
  designInOneInk,
  emptyDocument,
  type CustomizationTemplate,
  type DesignDocument,
  type FontRegistry,
  type Hex,
  type ImageCache,
  type Model3dRef,
  type PrintAreaCode,
  type SurfaceContent,
} from "../engine";
import { bagM, fakeMeasure, FONTS, sizer } from "../engine/__tests__/fixtures";
import type { PrintOption } from "../print-option-schema";
import { artworkListDtoSchema, type ArtworkKind } from "../schemas-artwork";

/** Screen printing of up to three colours, white and the underbase counted. */
export const SCREEN_3: PrintOption = {
  ...MOCK_PRINT_OPTIONS[0]!,
  printLayout: "FULL_WRAP",
  maxColours: 3,
};

/** The mock's drawing of that name, as the studio reads it. */
export function artwork(kind: ArtworkKind, name: string) {
  const item = artworkListDtoSchema.parse(artworkOf(kind)).items.find((i) => i.name === name);
  if (!item) throw new Error(`No drawing ${name}`);
  return item;
}

/**
 * A panel of the design library over a real editor and the mock's library (`designBackend`): only the services those
 * panels read; the cast stands in for the rest of the studio.
 */
export function renderArtworkPanel(
  panel: ReactNode,
  {
    template = bagM,
    option,
    underbase = false,
    content,
    readOnly = false,
    oneInk,
    fonts = FONTS,
    servedFontCodes = null,
    model3d = null,
  }: {
    template?: CustomizationTemplate;
    /** The chosen print option; none: a design with no print method yet. */
    option?: PrintOption | undefined;
    underbase?: boolean;
    content?: Partial<SurfaceContent>;
    readOnly?: boolean;
    /** The one ink the whole design is printed in. */
    oneInk?: Hex;
    fonts?: FontRegistry;
    servedFontCodes?: string[] | null;
    /** The product's `.glb`. */
    model3d?: Model3dRef | null;
  } = {},
) {
  const code: PrintAreaCode = template.printAreas[0]!.code;
  const empty = emptyDocument(template);
  const coloured: DesignDocument = {
    ...empty,
    ...(option
      ? {
          schemaVersion: 2 as const,
          print: { methodCode: option.methodCode, layout: option.printLayout, underbase, inks: [] },
        }
      : {}),
    surfaces: {
      ...empty.surfaces,
      [code]: { background: { kind: "none" }, elements: [], ...content },
    },
  };
  const images = { get: () => undefined } as unknown as ImageCache;
  const document = oneInk
    ? designInOneInk(coloured, inkPlan({ template, images }, oneInk))
    : coloured;
  const editor = createEditor({ template, document });
  editor.setActiveSurface(code);
  if (readOnly) editor.setReadOnly(true);
  const announce = vi.fn();
  const services = {
    editor,
    template,
    surfaces: createSurfaces(template),
    sizer,
    measure: fakeMeasure,
    fonts,
    servedFontCodes,
    design: { id: "design-1" },
    images,
    oneInkFiles: new OneInkFiles(editor),
    announce,
    printConfig: { printOptions: option ? [option] : [], model3d },
  } as unknown as StudioServices;
  renderWithProviders(
    <StudioProvider value={services}>
      <TooltipProvider>{panel}</TooltipProvider>
    </StudioProvider>,
  );
  return { editor, code, announce, services };
}

/** The `fill` of each path of the thumbnail in the button named `name`. */
export const fillsOf = (name: string) =>
  [...screen.getByRole("button", { name }).querySelectorAll("path")].map((p) =>
    p.getAttribute("fill"),
  );
