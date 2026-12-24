import type { DesignElement, TextElement } from "./schema";

// A group of texts (docs 12 §4.13, BR-28): what a text template places. Its parts are ordinary texts that name the same
// `groupId`, next to each other in the layer order; a group of one is no group.

/** The group an element is in, if any. */
export const groupIdOf = (el: DesignElement | undefined): string | undefined =>
  el?.type === "text" ? el.groupId : undefined;

/** The texts of a group, bottom first. */
export const groupParts = (elements: readonly DesignElement[], groupId: string): TextElement[] =>
  elements.filter((el): el is TextElement => el.type === "text" && el.groupId === groupId);

/** The element without its group. */
export function ungrouped<T extends DesignElement>(el: T): T {
  if (groupIdOf(el) === undefined) return el;
  const { groupId: _, ...rest } = el as T & { groupId?: string };
  return rest as T;
}

/** The layers as the customer moves them, bottom first: a group is one, any other element one of its own. */
export function layerUnits(elements: readonly DesignElement[]): DesignElement[][] {
  const units: DesignElement[][] = [];
  for (const el of elements) {
    const last = units.at(-1);
    const groupId = groupIdOf(el);
    if (last && groupId !== undefined && groupIdOf(last[0]) === groupId) last.push(el);
    else units.push([el]);
  }
  return units;
}

/**
 * The elements with every group in one piece (where its top part is) and no group of one. The same array when that is
 * so already.
 */
export function normalizeGroups(elements: DesignElement[]): DesignElement[] {
  const parts = new Map<string, DesignElement[]>();
  for (const el of elements) {
    const groupId = groupIdOf(el);
    if (groupId !== undefined) parts.set(groupId, [...(parts.get(groupId) ?? []), el]);
  }
  if (parts.size === 0) return elements;
  const next = elements.flatMap((el) => {
    const group = parts.get(groupIdOf(el) ?? "");
    if (!group) return [el];
    if (group.length === 1) return [ungrouped(el)];
    return group.at(-1) === el ? group : [];
  });
  return next.every((el, i) => el === elements[i]) ? elements : next;
}
