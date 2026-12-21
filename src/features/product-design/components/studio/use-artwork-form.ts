"use client";

import { useStore } from "zustand";

import type { ArtworkForm, EditorController } from "../../engine";
import { artworkFormOf, optionOf, type PrintOption } from "../../print-option-schema";

/**
 * The artwork form of the open document's print choice (`taperedCupArtwork` of the chosen option, BE `PrintArtwork`):
 * re-read when the customer switches the method or the layout, not on every edit.
 */
export function useArtworkForm(
  editor: EditorController,
  options: readonly PrintOption[],
): ArtworkForm {
  const methodCode = useStore(editor.store, (s) => s.document.print?.methodCode ?? null);
  const layout = useStore(editor.store, (s) => s.document.print?.layout ?? null);
  return artworkFormOf(optionOf(options, methodCode && layout ? { methodCode, layout } : null));
}
