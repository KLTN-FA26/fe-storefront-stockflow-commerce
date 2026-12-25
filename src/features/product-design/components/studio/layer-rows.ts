import {
  groupIdOf,
  layerUnits,
  type DesignElement,
  type EditorState,
  type TextElement,
} from "../../engine";
import { groupLabel, layerLabels } from "./layer-labels";

/** One line of the Layers panel: an element, a group of texts, or a text of an open group. */
export type LayerRow = {
  key: string;
  label: string;
  /** What the line selects: the element, or with `group` the group it is in. */
  id: string;
  group: boolean;
  /** The elements it hides, shows and locks. */
  elements: readonly DesignElement[];
  hidden: boolean;
  locked: boolean;
  selected: boolean;
  /** A group's: whether its texts are listed under it. */
  open?: boolean;
  /** A text listed under its group. */
  nested: boolean;
  top: boolean;
  bottom: boolean;
};

/**
 * The lines of the Layers panel, topmost first. A group is one line; its texts follow it while it is `open` or one of
 * them is selected. `top` and `bottom` say where a line can go no further.
 */
export function layerRows(
  elements: readonly DesignElement[],
  { selectedId, groupSelected }: Pick<EditorState, "selectedId" | "groupSelected">,
  open: ReadonlySet<string>,
): LayerRow[] {
  const labels = layerLabels(elements);
  const rowOf = (element: DesignElement, siblings: readonly unknown[], at: number) => ({
    key: element.id,
    label: labels[elements.indexOf(element)] ?? "",
    id: element.id,
    group: false,
    elements: [element],
    hidden: element.hidden,
    locked: element.locked,
    selected: element.id === selectedId && !groupSelected,
    top: at === siblings.length - 1,
    bottom: at === 0,
  });
  const units = layerUnits(elements);
  return units
    .flatMap((unit, at): LayerRow[] => {
      const [first] = unit;
      if (!first) return [];
      const groupId = groupIdOf(first);
      if (groupId === undefined || unit.length === 1)
        return [{ ...rowOf(first, units, at), nested: false }];
      const inside = unit.some((part) => part.id === selectedId);
      const shown = open.has(groupId) || (inside && !groupSelected);
      const parts = shown
        ? unit.map((part, i) => ({ ...rowOf(part as TextElement, unit, i), nested: true }))
        : [];
      return [
        ...parts,
        {
          ...rowOf(first, units, at),
          key: `group-${groupId}`,
          label: groupLabel(first.name),
          group: true,
          elements: unit,
          hidden: unit.every((part) => part.hidden),
          locked: unit.some((part) => part.locked),
          selected: inside && groupSelected,
          open: shown,
          nested: false,
        },
      ];
    })
    .reverse();
}
