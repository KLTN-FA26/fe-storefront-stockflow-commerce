import { countColours, normalizeInks, releaseInks } from "../engine/document/inks";
import { addToLibrary } from "../engine/document/library";
import type { DesignDocument, SurfaceContent } from "../engine/document/schema";
import { takesBackground } from "../engine/preflight/rules/print";
import { isDarkStock, isWhiteStock, type PrintAreaCode } from "../engine/template/schema";
import type { Art } from "./art";
import { cellsOf, type Cell, type SampleProduct } from "./cells";
import { byFace, type Piece, type Stage } from "./looks";
import { narrowed, paletteOf, type Palette, type PaletteId } from "./palettes";
import { drawnOn, type SampleSetting, type SampleWords } from "./pieces";
import type { Sample } from "./samples";

/** The drawings a sample may need on any product. */
export const artOf = ({ look, say }: Sample): Art[] => [
  ...look.uses,
  ...(say && "art" in say ? [say.art] : []),
];

function stageOf(
  cells: readonly Cell[],
  { template, option, isOneInk }: SampleProduct,
): Stage | null {
  const first = cells.find((cell) => cell.place === "main");
  if (!first) return null;
  const { kind } = template.model;
  // Not on brown paper, where white sinks in, nor in a design whose only ink the words are to be read in.
  const takesWhite = !isDarkStock(template) && !isOneInk && (option?.whiteInk ?? true);
  return {
    first,
    isBag: kind === "parametric-bag",
    isCup: kind === "parametric-cup",
    patterns: takesBackground(template, option?.printLayout),
    labels: isWhiteStock(template) || takesWhite,
  };
}

/** What the sample puts on every cell; null when it cannot be printed on this product. */
function plan({ look }: Sample, product: SampleProduct) {
  const cells = cellsOf(product, look.around);
  const stage = stageOf(cells, product);
  if (!stage) return null;
  const faces: { code: PrintAreaCode; cells: { cell: Cell; pieces: Piece[] }[] }[] = [];
  for (const [code, own] of byFace(cells)) {
    const dressed = [];
    for (const cell of own) {
      const pieces = look.dress(cell, stage);
      if (!pieces) return null;
      dressed.push({ cell, pieces });
    }
    faces.push({ code, cells: dressed });
  }
  return faces;
}

/** Whether the sample can be printed on the product. */
export const fits = (sample: Sample, product: SampleProduct): boolean =>
  plan(sample, product) !== null;

type Laid = Partial<Record<PrintAreaCode, SurfaceContent>>;

/** `doc` with `laid` on it and nothing else. An ink it had stays as the customer marked it while something is in it. */
function withOnly(doc: DesignDocument, laid: Laid): DesignDocument {
  const surfaces: DesignDocument["surfaces"] = {};
  for (const code of Object.keys({ ...doc.surfaces, ...laid }) as PrintAreaCode[])
    surfaces[code] = laid[code] ?? { background: { kind: "none" }, elements: [] };
  const { oneInk: _oneInk, ...rest } = doc;
  return releaseInks({ ...rest, surfaces }, doc.print?.inks.map(({ hex }) => hex) ?? []);
}

/** Whether the print method has room for the colours of `doc`. */
function isAffordable(doc: DesignDocument, { option, template }: SampleProduct): boolean {
  const { print } = normalizeInks(doc);
  if (!option || !print) return true;
  const count = countColours(print, option, isWhiteStock(template), false);
  return count.colours <= count.limit;
}

/**
 * The design `doc` turned into `sample`: what was on it is gone, the print choice stays. It takes as many of the
 * palette's colours as the print method has room for. The same document when the sample cannot be printed on this
 * product.
 */
export function layOut(
  doc: DesignDocument,
  sample: Sample,
  words: SampleWords,
  palette: PaletteId,
  setting: SampleSetting,
): DesignDocument {
  const faces = plan(sample, setting);
  if (!faces) return doc;
  const lay = (colours: Palette): DesignDocument => {
    const laid: Laid = {};
    for (const { code, cells } of faces) {
      const surface = setting.surfaces.byCode[code];
      if (surface)
        laid[code] = drawnOn(surface, cells, { sample, words, palette: colours, setting });
    }
    return withOnly(doc, laid);
  };
  const colours = paletteOf(palette, sample.colours, isDarkStock(setting.template));
  const [all, ...fewer] = narrowed(colours);
  let next = lay(all);
  for (const less of fewer) {
    if (isAffordable(next, setting)) break;
    next = lay(less);
  }
  const used = artOf(sample).flatMap(({ key }) => setting.art.get(key) ?? []);
  return used.reduce((design, { key, drawing }) => addToLibrary(design, key, drawing), next);
}
