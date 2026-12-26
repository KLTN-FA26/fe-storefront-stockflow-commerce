"use client";

import { useEffect, useMemo, useState } from "react";

import {
  disposeGlbTree,
  fileOfLink,
  isSeeThrough,
  loadGlb,
  paperColours,
  type CustomizationTemplate,
  type Hex,
  type PrintAreaCode,
} from "../../engine";
import { useStudio } from "./studio-context";

type Paper = Partial<Record<PrintAreaCode, Hex>>;

/** What a cup one sees through stands against (print data): between black and white, so that either ink shows on it. */
const BEHIND_GLASS: Hex = "#9CA3AE";

/** The ground of a product one sees through; `null` for one that hides what is behind it. */
export const backdropOf = ({ model }: Pick<CustomizationTemplate, "model">): Hex | null =>
  "material" in model && isSeeThrough(model.material) ? BEHIND_GLASS : null;

/** The files read so far (`fileOfLink`): the sheet, the samples and the unfolded product all ask for the same one. */
const known = new Map<string, Paper>();

/**
 * SF-05: the stock's colour of each print area as the product's `.glb` gives it (`paperColours`),
 * for the 2D editor to lay under the content. Read once per file (its bytes are cached for the 3D
 * view); without a file, or when it cannot be read, nothing (the editor stays on white). A clear or frosted cup has no
 * colour of its own: its sheet lies on the ground its 3D view stands against (`backdropOf`).
 */
export function usePaperColours(): Paper {
  const { printConfig, template } = useStudio();
  const url = printConfig.model3d?.url ?? null;
  const file = url === null ? null : fileOfLink(url);
  // Only draws again whoever asked for the file that has now been read.
  const [, setRead] = useState(file);

  useEffect(() => {
    if (!url || !file || known.has(file)) return;
    const control = new AbortController();
    loadGlb(url, { signal: control.signal })
      .then((root) => {
        known.set(file, paperColours(root));
        disposeGlbTree(root);
        if (!control.signal.aborted) setRead(`${file} read`);
      })
      // The 3D view says when the file cannot be read; the editor just stays on white.
      .catch(() => undefined);
    return () => control.abort();
  }, [url, file]);

  const read = file === null ? undefined : known.get(file);
  return useMemo(() => {
    const behind = backdropOf(template);
    const ground = behind ? template.printAreas.map(({ code }) => [code, behind]) : [];
    return { ...Object.fromEntries(ground), ...read };
  }, [template, read]);
}
