import { HOLDER_CUSTOMER } from "@/features/quote-request-progress/schemas";

import { fail, ok } from "./design-rows";

import type { MockResult, ProjectQuoteRequestRow } from "./design-rows";
import type { StoreContext } from "./design-store-context";

type Step = {
  key: "SALES_REVIEW" | "TECHNICAL_REVIEW" | "PREPARING_QUOTE" | "SENT" | "CUSTOMER_ANSWER";
  state: "DONE" | "CURRENT" | "TODO";
  /** SALES, PRODUCTION_COORDINATOR or the customer (`HOLDER_CUSTOMER`). */
  holder: { role: string };
  phase?: "CONFIRMING" | "PRICING" | "DRAFTING";
  since?: string;
  overdue: boolean;
  done?: number;
  total?: number;
};

const step = (
  key: Step["key"],
  state: Step["state"],
  role: Step["holder"]["role"],
  extra: Partial<Step> = {},
): Step => ({ key, state, holder: { role }, overdue: false, ...extra });

/**
 * The customer's five steps of a request (BE QuoteRequestProgress.forCustomer), over the mock's rows:
 * the design steps count the request's designs, a request whose designs are all approved waits for Sales
 * to confirm it, and one closed as QUOTED is being drafted: only a seeded request names the quote that answered it (as
 * the BE, a quote the customer was not shown is not named), sent and still to be answered. Jackson's non_null: no null
 * fields.
 */
function stepsOf(ctx: StoreContext, row: ProjectQuoteRequestRow): Step[] {
  const designs = row.lines
    .flatMap(({ designId }) => ctx.state().designs.find(({ id }) => id === designId) ?? [])
    .filter(({ status }) => status !== "ARCHIVED");
  const statuses = designs.map(({ status }) => status);
  const total = statuses.length;
  const passedSales = statuses.filter((s) => s === "PENDING_REVIEW" || s === "APPROVED").length;
  const approved = statuses.filter((s) => s === "APPROVED").length;
  const since = row.requestedAt;
  const quoted = row.status === "CLOSED" && row.closedOutcome === "QUOTED";
  const salesDone = quoted || (total > 0 && passedSales === total);
  const technicalDone = quoted || (total > 0 && approved === total);
  const counts = { done: 0, total };
  const steps: Step[] = [
    salesDone
      ? step("SALES_REVIEW", "DONE", "SALES", { done: total, total })
      : // as the BE: a design Sales still look at comes before one back with the customer
        statuses.includes("SALES_REVIEW")
        ? step("SALES_REVIEW", "CURRENT", "SALES", { since, done: passedSales, total })
        : statuses.includes("DRAFT")
          ? step("SALES_REVIEW", "CURRENT", HOLDER_CUSTOMER, { since, done: passedSales, total })
          : step("SALES_REVIEW", "TODO", "SALES", { done: passedSales, total }),
    technicalDone
      ? step("TECHNICAL_REVIEW", "DONE", "PRODUCTION_COORDINATOR", { done: total, total })
      : statuses.includes("PENDING_REVIEW")
        ? step("TECHNICAL_REVIEW", "CURRENT", "PRODUCTION_COORDINATOR", {
            since,
            done: approved,
            total,
          })
        : step("TECHNICAL_REVIEW", "TODO", "PRODUCTION_COORDINATOR", { done: approved, total }),
  ];
  if (row.quote) {
    return [
      ...steps,
      step("PREPARING_QUOTE", "DONE", "SALES", { done: total, total }),
      step("SENT", "CURRENT", HOLDER_CUSTOMER, { since: row.closedAt ?? since }),
      step("CUSTOMER_ANSWER", "TODO", "SALES"),
    ];
  }
  if (quoted) {
    steps.push(
      step("PREPARING_QUOTE", "CURRENT", "SALES", {
        phase: "DRAFTING",
        since: row.closedAt ?? since,
        done: total,
        total,
      }),
    );
  } else if (technicalDone && row.status === "OPEN") {
    // HOP-DONG-API 18/12 §7: every design approved, the request still open - Sales confirm it next. The BE dates that by
    // the last approval, which mostly lies before the request.
    const approvals = designs.flatMap(({ approvedAt }) => approvedAt ?? []).sort();
    steps.push(
      step("PREPARING_QUOTE", "CURRENT", "SALES", {
        phase: "CONFIRMING",
        since: approvals.at(-1) ?? since,
        ...counts,
      }),
    );
  } else {
    steps.push(step("PREPARING_QUOTE", "TODO", "SALES", counts));
  }
  steps.push(step("SENT", "TODO", HOLDER_CUSTOMER), step("CUSTOMER_ANSWER", "TODO", "SALES"));
  return steps;
}

/** GET /design-project-quote-requests/mine/{requestId}/progress: 404 for a request the mock does not hold. */
export function quoteRequestProgressOf(ctx: StoreContext, requestId: string): MockResult {
  const row = ctx.state().projectQuoteRequests.find((r) => r.id === requestId);
  if (!row) return fail(404, "NOT_FOUND", "Quote request not found");
  return ok({
    requestId: row.id,
    requestStatus: row.status,
    ...(row.quote ? { quoteId: row.quote.id, quoteNumber: row.quote.number } : {}),
    steps: stepsOf(ctx, row),
  });
}
