"use client";

import { useMemo } from "react";

import {
  groupElement,
  groupIdOf,
  groupParts,
  type DesignElement,
  type EditorController,
  type EditorState,
  type PrintAreaCode,
  type PrintSurface,
  type TextElement,
} from "../../engine";
import { useEditorState, useStudio, type StudioServices } from "./studio-context";

/**
 * What the customer has selected on the active surface: an element, or a whole group of texts (docs 12 BR-28). For a
 * group `element` is the box around its `parts` (`groupElement`), which the frame, the handles and the position fields
 * treat as any element; `patchElement` carries the parts along.
 */
export type Selection = {
  code: PrintAreaCode;
  surface: PrintSurface;
  element: DesignElement;
  parts?: readonly TextElement[] | undefined;
};

type Services = Pick<StudioServices, "surfaces" | "sizer">;
type Selected = Pick<EditorState, "document" | "activeSurface" | "selectedId" | "groupSelected">;

/** `element` of the active surface as a selection, or with `whole` the group it is in. */
export function selectionAt(
  { surfaces, sizer }: Services,
  { document, activeSurface: code }: Pick<EditorState, "document" | "activeSurface">,
  id: string | null,
  whole: boolean,
): Selection | null {
  const surface = surfaces.byCode[code];
  const elements = document.surfaces[code]?.elements ?? [];
  const element = elements.find((el) => el.id === id);
  if (!surface || !element) return null;
  const groupId = whole ? groupIdOf(element) : undefined;
  if (groupId === undefined) return { code, surface, element };
  const parts = groupParts(elements, groupId);
  return { code, surface, element: groupElement(parts, surface, sizer), parts };
}

/** The current selection, or `null`. */
export function currentSelection({
  editor,
  ...services
}: Services & { editor: EditorController }): Selection | null {
  const state = editor.store.getState();
  return selectionAt(services, state, state.selectedId, state.groupSelected);
}

/** `currentSelection`, followed. */
export function useSelection(): Selection | null {
  const { surfaces, sizer } = useStudio();
  const document = useEditorState((s: Selected) => s.document);
  const activeSurface = useEditorState((s: Selected) => s.activeSurface);
  const selectedId = useEditorState((s: Selected) => s.selectedId);
  const groupSelected = useEditorState((s: Selected) => s.groupSelected);
  return useMemo(
    () => selectionAt({ surfaces, sizer }, { document, activeSurface }, selectedId, groupSelected),
    [surfaces, sizer, document, activeSurface, selectedId, groupSelected],
  );
}
