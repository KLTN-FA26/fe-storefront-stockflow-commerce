"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef } from "react";

import {
  applyImageMeasurement,
  type DesignDocument,
  type EditorController,
  type PrintAreaCode,
} from "../../engine";
import { imageAnalysisQuery } from "../../image-analysis-queries";
import type { ImageColourAnalysis } from "../../types";
import { STUDIO_ANNOUNCEMENTS } from "./studio-announcer";

/** An image as prefill knows it: the element and the file it shows (a replaced image is read afresh). */
const prefillKey = (elementId: string, assetId: string) => `${elementId}:${assetId}`;

/**
 * Studio prefill of inks: once an image is placed (or replaced), read the BE's colour reading of it and fill in its
 * tone and inks as their own undo step. Never overrides what the customer set meanwhile (`applyImageMeasurement`
 * leaves an image whose tone is set); a reading that fails is ignored - the image stays, "Không chắc" as before. Each
 * image is filled once: undoing the fill leaves it undone.
 */
export function useImageInkPrefill({
  designId,
  editor,
  readOnly,
  announce,
}: {
  designId: string;
  editor: EditorController;
  readOnly: boolean;
  announce: (message: string) => void;
}) {
  const client = useQueryClient();
  const filled = useRef(new Set<string>());
  // An image back without a tone (a redo, a paste) whose reading came while it was undone - when there was nothing to
  // fill - is filled in once it is back. One already filled is left alone: an undo of its fill must stay undone.
  useEffect(() => {
    if (readOnly) return;
    const known = (assetId: string) =>
      client.getQueryData<ImageColourAnalysis>(imageAnalysisQuery(designId, assetId).queryKey);
    return editor.store.subscribe((state, previous) => {
      if (state.document === previous.document || !state.document.print) return;
      if (fillKnown(state.document, known, filled.current) === state.document) return;
      queueMicrotask(() =>
        editor.apply((doc) => {
          const next = fillKnown(doc, known, filled.current);
          markFilled(doc, next, filled.current);
          return next;
        }),
      );
    });
  }, [client, designId, editor, readOnly]);
  return useCallback(
    (code: PrintAreaCode, elementId: string, assetId: string) => {
      if (readOnly || !editor.store.getState().document.print) return;
      client.fetchQuery(imageAnalysisQuery(designId, assetId)).then(
        (reading) => {
          if (reading.outcome !== "ANALYSED") return;
          if (filled.current.has(prefillKey(elementId, assetId))) return;
          const measured = { tone: reading.tone, colours: reading.dominantColours };
          const before = editor.store.getState().document;
          const after = applyImageMeasurement(before, code, elementId, measured);
          if (after === before) return;
          filled.current.add(prefillKey(elementId, assetId));
          editor.apply(() => after);
          announce(
            reading.tone === "CONTINUOUS"
              ? STUDIO_ANNOUNCEMENTS.photoDetected
              : STUDIO_ANNOUNCEMENTS.inksDetected(measured.colours.length),
          );
        },
        () => undefined,
      );
    },
    [client, designId, editor, readOnly, announce],
  );
}

type Surfaces = [PrintAreaCode, DesignDocument["surfaces"][PrintAreaCode]][];

/**
 * Every image without a tone, not filled before, whose reading is known, filled in (`applyImageMeasurement`); the same
 * document if none.
 */
function fillKnown(
  doc: DesignDocument,
  known: (assetId: string) => ImageColourAnalysis | undefined,
  filled: ReadonlySet<string>,
): DesignDocument {
  let next = doc;
  for (const [code, surface] of Object.entries(doc.surfaces) as Surfaces) {
    for (const el of surface?.elements ?? []) {
      if (el.type !== "image" || el.tone !== undefined) continue;
      if (filled.has(prefillKey(el.id, el.assetId))) continue;
      const reading = known(el.assetId);
      if (reading?.outcome !== "ANALYSED") continue;
      next = applyImageMeasurement(next, code, el.id, {
        tone: reading.tone,
        colours: reading.dominantColours,
      });
    }
  }
  return next;
}

/** Remembers the images `after` filled in that `before` left without a tone. */
function markFilled(before: DesignDocument, after: DesignDocument, filled: Set<string>) {
  if (before === after) return;
  for (const surface of Object.values(after.surfaces)) {
    for (const el of surface?.elements ?? []) {
      if (el.type !== "image" || el.tone === undefined) continue;
      const was = Object.values(before.surfaces)
        .flatMap((s) => s?.elements ?? [])
        .find((b) => b.id === el.id);
      if (was?.type === "image" && was.tone === undefined)
        filled.add(prefillKey(el.id, el.assetId));
    }
  }
}
