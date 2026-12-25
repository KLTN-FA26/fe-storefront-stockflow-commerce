"use client";

import { useMemo } from "react";

import {
  countColours,
  hasContinuousImage,
  imageInkColours,
  MOST_COLOURS,
  normalizeInks,
  usedColours,
} from "../../engine/document/inks";
import type { ColourCount } from "../../engine/document/inks";
import type { Ink, PrintBlock } from "../../engine/document/schema";
import { isWhiteStock } from "../../engine/template/schema";
import { optionOf, type PrintOption } from "../../print-option-schema";
import { useEditorState, useStudio } from "./studio-context";

export type InkList = {
  /** The print block as it will be saved (every used colour listed, `normalizeInks`); null on a v1 document. */
  print: PrintBlock | null;
  /** The chosen print option, while the template still offers it. */
  option: PrintOption | undefined;
  /** Colours / plates against the option's limit (BE `PrintColours`); null without a print block or an option. */
  count: ColourCount | null;
  /** Past the method's limit, or past 12 whatever the policy. */
  over: boolean;
  /** Inks a visible element, image or background uses: these cannot be removed from the list. */
  used: ReadonlySet<string>;
  inks: readonly Ink[];
};

/**
 * The open document's ink list (FE-02 §A4, SF-3): the list as saved - what the customer listed plus every colour in
 * use - and the colour count the server's preflight will make under the chosen print option.
 */
export function useInkList(): InkList {
  const { printConfig, template } = useStudio();
  const document = useEditorState((s) => s.document);
  return useMemo(() => {
    const saved = normalizeInks(document);
    const print = saved.print ?? null;
    const option = optionOf(
      printConfig.printOptions,
      print ? { methodCode: print.methodCode, layout: print.layout } : null,
    );
    const count =
      print && option
        ? countColours(print, option, isWhiteStock(template), hasContinuousImage(saved))
        : null;
    const over = count !== null && (count.colours > count.limit || count.colours > MOST_COLOURS);
    const used = new Set<string>([...usedColours(saved), ...imageInkColours(saved)]);
    return { print, option, count, over, used, inks: print?.inks ?? [] };
  }, [document, printConfig.printOptions, template]);
}
