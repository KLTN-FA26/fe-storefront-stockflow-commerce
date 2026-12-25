"use client";

import { useQueries } from "@tanstack/react-query";
import { useEffect, useEffectEvent, useRef } from "react";
import { useStore } from "zustand";

import {
  applyImageMeasurement,
  isWhiteStock,
  type CustomizationTemplate,
  type DesignDocument,
  type EditorController,
  type PreflightAsset,
  type PrintAreaCode,
} from "../../engine";
import type { WhiteRules } from "../../engine/document/image-inks";
import { hexReadsWhite } from "../../engine/document/inks";
import { optionOf, type PreflightPrintOption } from "../../engine/preflight/rules/print-option";
import { imageAnalysisQuery } from "../../image-analysis-queries";
import type { ImageColourAnalysis } from "../../types";
import { STUDIO_ANNOUNCEMENTS } from "./studio-announcer";

/** The readings that came back, by asset id. */
export type ImageReadings = Readonly<Record<string, ImageColourAnalysis>>;

type Surfaces = [PrintAreaCode, DesignDocument["surfaces"][PrintAreaCode]][];

/** The images a design under a print method places (hidden ones may be shown again), as one string for a selector. */
function placedAssets(document: DesignDocument): string {
  if (!document.print) return "";
  const ids = new Set<string>();
  for (const surface of Object.values(document.surfaces))
    for (const el of surface?.elements ?? []) if (el.type === "image") ids.add(el.assetId);
  return [...ids].sort().join(" ");
}

/** What decides whether an image's white is printed: the stock, and the white ink of the method chosen. */
type WhitesPrinted = {
  whiteStock: boolean;
  printOptions: readonly PreflightPrintOption[] | undefined;
};

/** Asked of the document each time: a change of print method takes the white of the images away or brings it back. */
const whiteRulesOf = (
  doc: DesignDocument,
  { whiteStock, printOptions }: WhitesPrinted,
): WhiteRules => ({
  whiteStock,
  whiteInk: (doc.print && optionOf(printOptions, doc.print)?.whiteInk) ?? true,
});

/** The document with every reading known written into its images; the same document when it says so already. */
export function withReadings(
  doc: DesignDocument,
  readings: ImageReadings,
  printed: WhitesPrinted,
): DesignDocument {
  const white = whiteRulesOf(doc, printed);
  let next = doc;
  for (const [code, surface] of Object.entries(doc.surfaces) as Surfaces) {
    for (const el of surface?.elements ?? []) {
      const reading = el.type === "image" ? readings[el.assetId] : undefined;
      if (reading?.outcome !== "ANALYSED") continue;
      const { tone, dominantColours: colours, nearWhite } = reading;
      next = applyImageMeasurement(next, code, el.id, { tone, colours, nearWhite }, white);
    }
  }
  return next;
}

/** The load states, with what the images' readings add for the checks: the white in them. */
export function withWhiteGrounds(
  status: Readonly<Record<string, PreflightAsset>>,
  readings: ImageReadings,
): Readonly<Record<string, PreflightAsset>> {
  return Object.fromEntries(
    Object.entries(status).map(([id, asset]) => [
      id,
      {
        ...asset,
        whiteBackground: readings[id]?.whiteBackground === true,
        whiteAreas:
          readings[id]?.nearWhite === true ||
          readings[id]?.dominantColours.some(hexReadsWhite) === true,
      },
    ]),
  );
}

/**
 * The colours of the design's images (docs 12 BR-05, settled 2026-12-24): reads the BE's colour reading of every image
 * placed and keeps it written in the document, whatever the document said before - a draft of the studio that still
 * asked the customer included. It is no edit of theirs, so it is no undo step (`EditorController.derive`). A reading
 * that fails or could not tell changes nothing: the server reads the image again at submission. Returns the readings.
 */
export function useImageInks({
  designId,
  editor,
  template,
  printOptions,
  readOnly,
  announce,
}: {
  designId: string;
  editor: EditorController;
  template: CustomizationTemplate;
  printOptions: readonly PreflightPrintOption[] | undefined;
  readOnly: boolean;
  announce: (message: string) => void;
}): ImageReadings {
  const key = useStore(editor.store, (state) => placedAssets(state.document));
  // A design that can no longer be changed keeps what it was sent with.
  const assetIds = key && !readOnly ? key.split(" ") : [];
  const readings = useQueries({
    queries: assetIds.map((assetId) => imageAnalysisQuery(designId, assetId)),
    combine: (results): ImageReadings =>
      Object.fromEntries(
        results.flatMap(({ data }, i) => (data ? [[assetIds[i] ?? "", data] as const] : [])),
      ),
  });
  const whiteStock = isWhiteStock(template);

  useEffect(() => {
    if (readOnly) return;
    const write = () =>
      editor.derive((doc) => withReadings(doc, readings, { whiteStock, printOptions }));
    write();
    // An undo or a redo may bring back an image as it was before its reading came.
    return editor.store.subscribe((state, previous) => {
      if (state.document !== previous.document) queueMicrotask(write);
    });
  }, [editor, readings, whiteStock, printOptions, readOnly]);

  // The images the design opened with are not news.
  const told = useRef(new Set(assetIds));
  const tell = useEffectEvent((assetId: string, reading: ImageColourAnalysis) => {
    if (reading.outcome !== "ANALYSED" || readOnly) return;
    const white = whiteRulesOf(editor.store.getState().document, { whiteStock, printOptions });
    const printsWhite = !white.whiteStock && white.whiteInk;
    announce(
      reading.tone === "CONTINUOUS"
        ? STUDIO_ANNOUNCEMENTS.photoDetected
        : STUDIO_ANNOUNCEMENTS.inksDetected(
            reading.dominantColours.filter((hex) => printsWhite || !hexReadsWhite(hex)).length,
          ),
    );
  });
  useEffect(() => {
    for (const [assetId, reading] of Object.entries(readings)) {
      if (told.current.has(assetId)) continue;
      told.current.add(assetId);
      tell(assetId, reading);
    }
  }, [readings]);
  return readings;
}
