import type { DesignDocument, DesignElement, SurfaceContent } from "../document/schema";
import type { ElementSizer } from "../geometry/element";
import type { InkTones } from "../render/ink-tones";
import type { PrintSurface, SurfaceSet } from "../surfaces/types";
import type { CustomizationTemplate, PrintAreaCode } from "../template/schema";
import type { PreflightPrintOption } from "./rules/print-option";

/** Spec §7 (Module 12 part A). A `fail` blocks submitting for review; a `note` is advice and never blocks. */
export type PreflightRuleId =
  | "OUTSIDE_PRINT_AREA"
  | "DPI_BELOW_MIN"
  | "FONT_NOT_ALLOWED"
  | "ASSET_INVALID"
  | "EMPTY_DESIGN"
  | "CROSSES_SAFE_AREA"
  | "ON_SEAM"
  | "TOO_THIN"
  | "PLACEHOLDER_TEXT"
  | "WHITE_ON_KRAFT"
  | "VARIANT_UNAVAILABLE"
  | "NO_CARTON_SPEC"
  | "NO_PRINT_OPTION"
  | "PRINT_CHOICE_MISSING"
  | "PRINT_CHOICE_UNAVAILABLE"
  | "COLOR_COUNT_EXCEEDED"
  | "TONE_NOT_ALLOWED"
  | "WHITE_NOT_AVAILABLE"
  | "WHITE_BACKGROUND"
  | "WHITE_AREAS_BARE"
  | "SURFACE_NOT_IN_LAYOUT"
  | "BACKGROUND_IN_FRAMES";

export type PreflightLevel = "fail" | "note";

/**
 * One finding. `surfaceCode` and `elementId` let the panel locate it: element rules carry both,
 * surface rules (the background's colour) only the surface, and the document-level `EMPTY_DESIGN` and the variant
 * rules neither.
 */
export type PreflightIssue = {
  ruleId: PreflightRuleId;
  level: PreflightLevel;
  message: string;
  surfaceCode?: PrintAreaCode;
  elementId?: string;
};

export type PreflightReport = {
  result: "Pass" | "Fail";
  issues: PreflightIssue[];
};

/** What the engine knows about an uploaded asset, keyed by `assetId`. */
export type PreflightAsset = {
  contentType: string;
  sizeBytes: number;
  status: "ready" | "error";
  /** Black and white only, or other tones (`inkTonesOf`); absent or null when not known - a black-only rule warns. */
  inkTones?: InkTones | null;
  /** It lies on a white ground of its own (the BE's reading); absent when not known. */
  whiteBackground?: boolean;
  /** It has white areas (the BE's reading); absent when not known. */
  whiteAreas?: boolean;
};

/** What the engine knows about the chosen variant's print configuration (docs 12 BR-05, B25). */
export type PreflightVariant = {
  /** The variant is `ACTIVE` and its product still takes designs. */
  usable: boolean;
  hasCartonSpec: boolean;
  /**
   * FE-02 §A1: the template's print options, for the print-choice and colour-count checks (`rules/print.ts`); absent
   * when the caller does not know them (nothing is checked then).
   */
  printOptions?: readonly PreflightPrintOption[];
};

export type PreflightInput = {
  document: DesignDocument;
  template: CustomizationTemplate;
  surfaces: SurfaceSet;
  sizer: ElementSizer;
  assets: Readonly<Record<string, PreflightAsset>>;
  /** Load state per `fontCode`; a font with no entry has not been requested and is not an error. */
  fontStatus: Readonly<Record<string, "ready" | "loading" | "error">>;
  /**
   * The font codes the BE lists (`GET /design-fonts`, BE-18); absent or `null` until read (or when the read failed):
   * then no font is refused for being unlisted.
   */
  servedFontCodes?: readonly string[] | null;
  variant: PreflightVariant;
  /** The files are drawn from what is stored: a picture in one ink the studio has not made yet fails then. */
  asStored?: boolean;
};

/** One print surface of the design as the per-surface rules see it. */
export type SurfaceScope = {
  input: PreflightInput;
  code: PrintAreaCode;
  surface: PrintSurface;
  content: SurfaceContent;
  /** Visible elements only: a hidden element is not printed, so no rule applies to it. */
  elements: DesignElement[];
};
