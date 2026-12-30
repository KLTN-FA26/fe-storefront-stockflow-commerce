/**
 * Public entry of the design engine. Components import the engine only from here; the data layer
 * imports the specific schema modules so the heavier parts never reach the catalog bundles.
 * Test fixtures are not exported.
 */

// Template and print surfaces
export {
  BLACK_INK,
  customizationTemplateSchema,
  printAreaCodeSchema,
  type BagModel,
  type BoxModel,
  type CupModel,
  isDarkStock,
  isWhiteStock,
  stockSchema,
  takesPng,
  type CustomizationTemplate,
  type MaterialKind,
  type MeasuredModel,
  type Stock,
  type PrintArea,
  type PrintAreaCode,
  type ProductKind,
  type ProductModel,
} from "./template/schema";
export { inkTonesOf, inkTonesOfPixels, type InkTones } from "./render/ink-tones";
export {
  areaFramed,
  areaFramedSet,
  createSurfaces,
  cupSector,
  isCylindricalCup,
  medianStretch,
  type CupSector,
  type FlatPoint,
  type Guide,
  type ArtworkForm,
  type PrintSurface,
  type SurfacePoint,
  type SurfaceSet,
} from "./surfaces";

// Design document
export {
  designDocumentSchema,
  hexSchema,
  IMAGE_TONES,
  MAX_DOCUMENT_BYTES,
  MAX_INKS,
  MAX_ELEMENTS_PER_SURFACE,
  PATTERN_TILE_MM,
  type Background,
  type DesignDocument,
  type DesignElement,
  type DesignLibrary,
  type DrawingElement,
  type Hex,
  type ImageElement,
  type ImageTone,
  type Ink,
  type LibraryDrawing,
  type PrintBlock,
  type Placement,
  type ShapeElement,
  type Stroke,
  type SurfaceContent,
  type TextElement,
} from "./document/schema";
export { documentByteSize, emptyDocument, emptySurface, migrateDocument } from "./document/factory";
export {
  addElement,
  addElements,
  appendStroke,
  copyElements,
  copySurface,
  duplicateElement,
  removeElement,
  removeElements,
  restackElement,
  setBackground,
  setBackgroundAll,
  updateElement,
  updateElements,
} from "./document/commands";
export { groupIdOf, groupParts, layerUnits } from "./document/groups";
export {
  assignColours,
  fitsLimit,
  freeColour,
  type ColourContext,
} from "./document/assign-colours";
export {
  addToLibrary,
  documentForSave,
  newShapeElement,
  pruneLibrary,
  slotCount,
} from "./document/library";
export { DocumentHistory } from "./document/history";
export {
  countColours,
  hasContinuousImage,
  inksOfBackground,
  isWhiteInk,
  MOST_COLOURS,
  inksOfElement,
  hexReadsWhite,
  normalizeInks,
  releaseInks,
  usedColours,
  type ColourCount,
  type ColourRules,
} from "./document/inks";
export {
  applyImageMeasurement,
  INK_MERGE_DISTANCE,
  type MeasuredImage,
} from "./document/image-inks";
export { retargetDocument } from "./document/retarget";
export { PRINT_SWATCHES } from "./document/palette";

// Geometry
export {
  applyToPoint,
  IDENTITY,
  invert,
  multiply,
  rotate,
  scale,
  translate,
  type Mat2D,
} from "./geometry/affine";
export {
  arcOffsetU,
  clampPlacement,
  containmentPoints,
  createSizer,
  elementFlip,
  elementMatrix,
  elementOutline,
  hitTest,
  isWrapped,
  paintedBox,
  wrapColumnMatrix,
  type ElementSizer,
  type Flip,
} from "./geometry/element";
export { anchoredPlacement, groupElement, moveGroup, placeOffset } from "./geometry/group";
export {
  polarWarp,
  warpBounds,
  warpStretch,
  warpToFlat,
  warpToLocal,
  type PolarWarp,
} from "./geometry/polar-warp";
export { alongEdges, boundsOf, pointInPolygon } from "./geometry/polygon";
export { simplifyRdp } from "./geometry/simplify";
export type { PathCmd, PointMm, RectMm } from "./geometry/types";
export { effectiveDpi, MM_PER_INCH, mmToPt, mmToPx, ptToMm, pxToMm } from "./geometry/units";

// Library artwork (docs 12 §4.13)
export { BASE_SHAPES, baseSize, type BaseShape } from "./artwork/base-shape";

// Rendering
export {
  createCanvasMeasurer,
  FALLBACK_FONT_FAMILY,
  fontCss,
  fontSizePx,
  type FontRegistry,
  type TextMeasurer,
  TEXT_RENDERING,
} from "./render/fonts";
export { layoutText, type TextLayout, type TextLine } from "./render/text-layout";
export type { ComposeTarget, DrawOp } from "./render/ops";
export { compose, type ComposeInput } from "./render/compose";
export { arcGlyphs, type ArcGlyph } from "./render/arc-text";
export {
  execute,
  type AroundOp,
  type ChromeColors,
  type Ctx2D,
  type RenderEnv,
} from "./render/execute";
export { strokePolygon } from "./render/brush";
export {
  browserDecode,
  ImageCache,
  PROXY_MAX_EDGE,
  type Decode,
  type DecodedImage,
  type ImageVariant,
  type IsPinned,
} from "./render/image-cache";
export { renderSurface, surfacePx } from "./render/render-surface";

// Uploaded images and SVG logos
export {
  MAX_IMAGE_PIXELS,
  readImageDimensions,
  type ImageHeader,
  type ImageHeaderType,
} from "./assets/image-header";
export {
  prepareSvg,
  rasterizeSvg,
  svgIntrinsicSize,
  svgRasterSize,
  type SvgSize,
} from "./assets/svg";

// "Xóa nền ảnh": taking an image off its plain ground
export type { PixelImage, RemovalOptions } from "./assets/cutout-pixels";
export { readGround, type Ground } from "./assets/ground";
export { MAX_STRENGTH, MIN_STRENGTH, removeGround } from "./assets/remove-background";

// "1 màu": an image, or the whole design, printed with one ink
export { INK_AMOUNT, layInk, startSetting, type InkSetting } from "./assets/one-ink";
export { readPicture, type PictureKind } from "./assets/picture-kind";
export { finish, readTones, type ToneMap } from "./assets/tone-map";
export { rgbOf } from "./assets/cutout-pixels";
export { relativeLuminance } from "./document/luminance";
export {
  asPlaced,
  drawnAssetId,
  fullColourPatch,
  imagesOf,
  inkOf,
  isMade,
  madeHere,
  oneInkKey,
  oneInkPatch,
  originalAssetId,
  withFullColour,
  withMadePicture,
} from "./document/one-ink";
export {
  colourAt,
  colourBehind,
  designInAnotherInk,
  designInColour,
  designInOneInk,
  firstInk,
  keptInOneInk,
} from "./document/one-ink-design";
export { BARE, drawingInInk, isDarkInk, letteringInInk, type InkPlan } from "./document/in-ink";
export type { OneInk, OneInkSetting } from "./document/schema";

// Preflight
export { runPreflight } from "./preflight/run";
export { facePrinted } from "./surfaces/print-frames";
export { cupBehind, unionRect, type PictureExtent } from "./surfaces/cup-behind";
export { FRAME_VIEW_MARGIN_MM, frameSides, frameView } from "./surfaces/frame-view";
export {
  BACKGROUND_IN_FRAMES_MESSAGE,
  SURFACE_NOT_IN_LAYOUT_MESSAGE,
  takesBackground,
} from "./preflight/rules/print";
export { isNearWhite } from "./preflight/rules/color";
export { VARIANT_OK } from "./preflight/rules/variant";
export { dpiTier, placedDpi, printDpi, PRINT_DPI_FLOOR } from "./preflight/rules/resolution";
export type {
  PreflightAsset,
  PreflightInput,
  PreflightIssue,
  PreflightLevel,
  PreflightReport,
  PreflightRuleId,
  PreflightVariant,
} from "./preflight/types";

// Export
export { canonicalJson, documentChecksum, sha256Hex } from "./export/checksum";
export { buildSpecSummary, specText, type SpecSummary } from "./export/summary";
export {
  A4_HEIGHT_MM,
  A4_WIDTH_MM,
  buildPrintPdf,
  buildSheetPdf,
  GUIDES_LAYER_NAME,
  type PrintBand,
  type PrintGuide,
  type PrintGuideKind,
  type PrintJob,
  type PrintPage,
} from "./export/print-pdf";
export { ISO_COATED_V2, type OutputCondition, type PrintProfiles } from "./export/pdfx";
export { pathBounds } from "./export/pdf-path";
export {
  createPdfCanvas,
  type GlyphCmd,
  type GlyphOutliner,
  type TextOutline,
  type TextSetter,
  type VectorArt,
} from "./export/pdf-canvas";
export { buildBriefPdf, buildTextPdf, type BriefFonts, type TextPage } from "./export/brief-pdf";
export { blankSheets, type BlankSheet } from "./export/blank/model";
export { BLANK_MAP_MM, drawBlankMap, drawBlankSheet } from "./export/blank/draw";
export type { VectorPage } from "./export/vector-page";
export { elementLayerName, printLayerNames } from "./export/print-layers";
export { MAX_BAND_PIXELS, printBands, type BandRows } from "./export/print-bands";
export {
  buildDesignBrief,
  type BriefArea,
  type BriefElement,
  type DesignBrief,
} from "./export/brief/model";
export { BRIEF_PAGE_MM, briefPages, type BriefPage } from "./export/brief/layout";
export { drawBriefPage, type BriefImages } from "./export/brief/draw";
export type { BriefCtx, BriefStyle } from "./export/brief/pen";

// Editor
export { snapPlacement, surfaceSnapTargets, type SnapResult, type SnapTarget } from "./editor/snap";
export {
  createEditor,
  MAX_ZOOM,
  MIN_ZOOM,
  type EditorController,
  type EditorState,
  type ToolId,
} from "./editor/controller";
export {
  resolveShortcut,
  type Shortcut,
  type ShortcutAction,
  type ShortcutKeyEvent,
} from "./editor/shortcuts";

// The .glb link of a print configuration (spec 2026-11-13 §3)
export { model3dRefSchema, type Model3dRef } from "./model3d/schema";
export {
  buildGlbScene,
  disposeGlbScene,
  disposeGlbTree,
  fileOfLink,
  loadGlb,
  Model3dError,
  paperColours,
  type Model3dErrorCode,
  type Model3dLoadReason,
} from "./model3d";

// Live 3D preview (the viewer's three.js; the .glb loader above is imported on demand)
export {
  ProductViewer,
  type LidState,
  type ViewerOptions,
  type ZoomRoom,
} from "./viewer3d/product-viewer";
export { buildProductCopy, type ProductCopy } from "./viewer3d/product-copy";
export { isSeeThrough, stockColour } from "./viewer3d/materials";
export { isWebGLAvailable } from "./viewer3d/webgl";
