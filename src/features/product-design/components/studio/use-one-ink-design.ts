"use client";

import { useEffect } from "react";

import {
  keptInOneInk,
  type CustomizationTemplate,
  type DesignDocument,
  type EditorController,
  type ImageCache,
} from "../../engine";
import { inkPlan } from "./one-ink-design-actions";

/**
 * Keeps a design in one ink in that ink: a text, a drawing, an image or a ground that comes into it takes the ink at
 * once, and the brush draws in it. Its own colours are kept for "Nhiều màu". That follows from the customer's edit and
 * is part of it, so it is no undo step of its own.
 */
export function useOneInkDesign({
  editor,
  template,
  images,
  readOnly,
}: {
  editor: EditorController;
  template: CustomizationTemplate;
  images: ImageCache;
  readOnly: boolean;
}): void {
  useEffect(() => {
    if (readOnly) return;
    const keep = (before?: DesignDocument) => {
      const { oneInk } = editor.store.getState().document;
      if (!oneInk) return;
      const plan = inkPlan({ template, images }, oneInk.color);
      editor.derive((doc) => keptInOneInk(doc, plan, before));
      if (before?.oneInk?.color !== oneInk.color) editor.setBrush({ color: oneInk.color });
    };
    keep();
    return editor.store.subscribe((state, previous) => {
      if (state.document !== previous.document) queueMicrotask(() => keep(previous.document));
    });
  }, [editor, template, images, readOnly]);
}
