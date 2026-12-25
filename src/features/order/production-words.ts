/**
 * How far the printing of an order is, in the words of its customer. Pure.
 *
 * The BE counts the pieces of a line only when the order is released to the warehouse (CustomerOrdersService#production:
 * NOT_STARTED and none made until then, DONE and all of them after), so while the goods are being printed it is the order's
 * own state that tells it. An older BE counted them as they were made, or said nothing of a line.
 */

import { DEAL_PLACE, DEAL_STEPS, type DealSteps } from "@/lib/domain/deal-steps";
import { formatNumber } from "@/lib/format/number";

import { displayGroup, type OrderDisplayGroup } from "./lifecycle";
import { isPrinted, printsNothing } from "./selectors";

import type { Order, OrderLine, ProductionState } from "./types";

/** Its production orders are with the workshops. */
const UNDER_WAY: ReadonlySet<OrderDisplayGroup> = new Set<OrderDisplayGroup>([
  "AWAITING_STOCK",
  "IN_PRODUCTION",
]);

/** The goods are made: the order stands at a step after the printing, or past them all. */
function pastProduction(group: OrderDisplayGroup): boolean {
  const place = DEAL_PLACE[group];
  if (place === null) return group !== "CANCELLED";
  return DEAL_STEPS.indexOf(place) > DEAL_STEPS.indexOf("production");
}

/** Where the printing of a line stands; null for an order on hold, which does not say what it was at before. */
export function lineProductionState(
  line: Pick<OrderLine, "production" | "designName" | "print">,
  group: OrderDisplayGroup,
): ProductionState | null {
  const state = line.production?.state;
  // Said of a line that is printed all the same, it says nothing of how far that is.
  const said = state === "NOT_REQUIRED" && isPrinted(line) ? undefined : state;
  if (said && said !== "NOT_STARTED") return said;
  if (UNDER_WAY.has(group)) return "IN_PROGRESS";
  if (group === "UNDER_REVIEW") return null;
  return !said && pastProduction(group) ? "DONE" : "NOT_STARTED";
}

/** The one thing the docket says of the production sheet. */
export function productionFact(
  order: Pick<Order, "status" | "statusGroup" | "lines">,
  steps: DealSteps,
): string {
  if (printsNothing(order)) return "Không phải in";
  const lines = order.lines.filter(isPrinted);
  const all = lines.reduce((sum, { quantity }) => sum + quantity, 0);
  const good = lines.reduce(
    (sum, { production, quantity }) => sum + Math.min(production?.goodQuantity ?? 0, quantity),
    0,
  );
  if (good > 0 && good < all) return `${formatNumber(good)}/${formatNumber(all)} cái đạt`;
  if (steps.production === "done") return `Đã xong ${formatNumber(all)} cái`;
  if (steps.production === "now") {
    const group = displayGroup(order);
    if (UNDER_WAY.has(group)) return "Đang thực hiện";
    return group === "UNDER_REVIEW" ? "Đơn đang được xem xét" : "Sắp bắt đầu";
  }
  return steps.contract === "done" ? "Sau khi thanh toán" : "Sau khi ký hợp đồng";
}
