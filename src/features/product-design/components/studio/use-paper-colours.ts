"use client";

import { useEffect, useState } from "react";

import { disposeGlbTree, loadGlb, paperColours, type Hex, type PrintAreaCode } from "../../engine";
import { useStudio } from "./studio-context";

type Paper = Partial<Record<PrintAreaCode, Hex>>;

const NONE: Paper = {};

/**
 * SF-05: the stock's colour of each print area as the product's `.glb` gives it (`paperColours`),
 * for the 2D editor to lay under the content. Read once per file (its bytes are cached for the 3D
 * view); without a file, or when it cannot be read, nothing (the editor stays on white).
 */
export function usePaperColours(): Paper {
  const url = useStudio().printConfig.model3d?.url ?? null;
  const [read, setRead] = useState<{ url: string; paper: Paper } | null>(null);

  useEffect(() => {
    if (!url) return;
    const control = new AbortController();
    loadGlb(url, { signal: control.signal })
      .then((root) => {
        const paper = paperColours(root);
        disposeGlbTree(root);
        if (!control.signal.aborted) setRead({ url, paper });
      })
      // The 3D view says when the file cannot be read; the editor just stays on white.
      .catch(() => undefined);
    return () => control.abort();
  }, [url]);

  return read && read.url === url ? read.paper : NONE;
}
