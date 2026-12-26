import { formatNumber } from "@/lib/format";

import { isReturned, isUnderReview } from "../lifecycle";

import type { Design } from "../types";

/** So many designs of a project that stand at the same place. */
export interface DesignsAt {
  /** "2 bản nháp". */
  said: string;
  /** Sent back: nothing happens to these until the customer has changed them. */
  returned: boolean;
}

/** The customer's own work first, then ours, then what is done. */
const PLACES: readonly { name: string; holds: (design: Design) => boolean }[] = [
  { name: "cần sửa", holds: isReturned },
  { name: "nháp", holds: (design) => design.status === "DRAFT" && !isReturned(design) },
  { name: "đang duyệt", holds: ({ status }) => isUnderReview(status) },
  { name: "đã duyệt", holds: ({ status }) => status === "APPROVED" },
];

/**
 * A project is several products, each on a way of its own, so it has no state to name: it is told by how many of its
 * designs stand where. Deleted ones stand nowhere.
 */
export const designsByPlace = (designs: readonly Design[]): DesignsAt[] =>
  PLACES.flatMap(({ name, holds }) => {
    const count = designs.filter(holds).length;
    return count > 0
      ? [{ said: `${formatNumber(count)} bản ${name}`, returned: holds === isReturned }]
      : [];
  });
