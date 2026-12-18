"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";

import { applyImageMeasurement, type EditorController, type PrintAreaCode } from "../../engine";
import { imageAnalysisQuery } from "../../image-analysis-queries";
import { STUDIO_ANNOUNCEMENTS } from "./studio-announcer";

/**
 * Studio prefill of inks: once an image is placed (or replaced), read the BE's colour reading of it and fill in its
 * tone and inks as their own undo step. Never overrides what the customer set meanwhile (`applyImageMeasurement`
 * leaves an image whose tone is set); a reading that fails is ignored - the image stays, "Không chắc" as before.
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
  return useCallback(
    (code: PrintAreaCode, elementId: string, assetId: string) => {
      if (readOnly || !editor.store.getState().document.print) return;
      client.fetchQuery(imageAnalysisQuery(designId, assetId)).then(
        (reading) => {
          if (reading.outcome !== "ANALYSED") return;
          const measured = { tone: reading.tone, colours: reading.dominantColours };
          const before = editor.store.getState().document;
          const after = applyImageMeasurement(before, code, elementId, measured);
          if (after === before) return;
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
