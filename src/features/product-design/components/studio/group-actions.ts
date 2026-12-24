import {
  addElements,
  clampPlacement,
  copyElements,
  inksOfElement,
  moveGroup,
  releaseInks,
  updateElements,
  type EditorController,
  type Hex,
  type TextElement,
} from "../../engine";
import type { Selection } from "./selection";
import { STUDIO_ANNOUNCEMENTS } from "./studio-announcer";
import type { StudioServices } from "./studio-context";

/** What only a group of texts can do (docs 12 BR-28); what it shares with an element is in `element-actions.ts`. */
export type GroupSelection = Selection & { parts: readonly TextElement[] };

/** How far the copy of a group sits from it, as `duplicateElement` puts the copy of an element. */
const COPY_OFFSET_MM = 5;

/** A copy of the group, a group of its own; nothing where the face has no room for all of it. */
export function duplicateGroup(
  editor: EditorController,
  { code, surface, element, parts }: GroupSelection,
): boolean {
  const copies = copyElements(parts, editor.newId);
  const from = element.placement;
  const to = clampPlacement(
    { ...from, u: from.u + COPY_OFFSET_MM, v: from.v + COPY_OFFSET_MM },
    surface,
  );
  const placements = moveGroup(copies, from, to, surface);
  const moved = copies.map((copy) => ({
    ...copy,
    placement: placements.get(copy.id) ?? copy.placement,
  }));
  editor.apply((doc) => {
    const top = doc.surfaces[code]?.elements.findIndex((el) => el.id === parts.at(-1)?.id) ?? -1;
    return addElements(doc, code, moved, top + 1);
  });
  const [first] = moved;
  const placed = editor.store.getState().document.surfaces[code]?.elements ?? [];
  if (first && placed.some((el) => el.id === first.id)) editor.select(first.id, { group: true });
  return true;
}

/** The colours a group prints, each once, in the order its parts use them. */
export const groupColours = (parts: readonly TextElement[]): Hex[] => [
  ...new Set(parts.flatMap(inksOfElement)),
];

/** One colour of a group to another, wherever its parts use it, in one undo step; the old ink goes if nothing else has it. */
export function recolourGroup(
  editor: EditorController,
  { code, parts }: GroupSelection,
  from: Hex,
  to: Hex,
) {
  const changed = (hex: Hex) => (hex === from ? to : hex);
  editor.apply((doc) =>
    releaseInks(
      updateElements(
        doc,
        code,
        new Map(
          parts.map(({ id, color, outline }) => [
            id,
            {
              color: changed(color),
              ...(outline?.color === from ? { outline: { ...outline, color: to } } : {}),
            },
          ]),
        ),
      ),
      [from],
    ),
  );
}

/** Each part of the group a text of its own; the first one is selected. */
export function ungroup(
  { editor, announce }: Pick<StudioServices, "editor" | "announce">,
  { code, parts }: GroupSelection,
) {
  editor.apply((doc) =>
    updateElements(doc, code, new Map(parts.map(({ id }) => [id, { groupId: undefined }]))),
  );
  announce(STUDIO_ANNOUNCEMENTS.ungrouped);
}
