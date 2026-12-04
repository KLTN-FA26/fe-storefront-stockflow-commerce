import { quoteShippingAddresses } from "./customer-addresses";
import { fail, stableGuid } from "./design-rows";

import type {
  DesignRow,
  FieldError,
  MockResult,
  ProjectQuoteRequestRow,
  ProjectRow,
} from "./design-rows";
import type { StoreContext } from "./design-store-context";

/**
 * A project's deals in progress and the merge ask into one (flow audit 2026-12-03 §4; BE
 * DesignProjectQuoteRequestService.options, QuoteRequestMergeService.askMerge, ProjectDealsAdapter):
 *  - every ACTIVE project with an approved design has one QUOTE deal, SENT, priced for the default
 *    shipping address: mergeable from that address, `OTHER_ADDRESS` from any other;
 *  - a merge names the quote AND its `quoteVersion` (400 `VALIDATION_FAILED` without either), takes
 *    approved designs only (409 `DESIGN_NOT_APPROVED`, `details.designIds`), folds into the ask
 *    already waiting on that quote, and refuses a design already on that ask without REPLACE / ADD
 *    (409 `QUOTE_REQUEST_DESIGN_ALREADY_ASKED`, reason null as BE's);
 *  - a quote moved since the version read is 409 `QUOTE_MERGE_TARGET_CHANGED` (`details.quoteVersion`),
 *    one that takes no ask from this address 409 `QUOTE_MERGE_TARGET_INVALID` (`details.reason`);
 *  - a SENT quote is asked to change for the customer: its version moves.
 * Pending asks appear in options as MERGE_ASK with requestId, target quoteId and cartons.
 */

/** BE `QuoteRequestRules.MAX_CARTONS`. */
const MAX_CARTONS = 1_000_000;

type LineAsk = {
  designId: string;
  cartons: number;
  whenAlreadyAsked?: "REPLACE" | "ADD" | "SEPARATE";
};

/** BE DesignQuoteOptionsResponse.Deal. */
export type MockDeal = {
  kind: "QUOTE";
  quoteId: string;
  quoteNumber: string;
  quoteVersion: number;
  status: string;
  orderNumber: null;
  contractStatus: null;
  deliveryAddressId: string | null;
  deliveryAddressLabel: string | null;
  mergeable: boolean;
  notMergeableReason: string | null;
  pendingMergeAsk: string | null;
  baseQuoteId: null;
  supplementNumber: null;
};

const pendingOn = (ctx: StoreContext, quoteId: string) =>
  ctx
    .state()
    .projectQuoteRequests.find(
      (r) => r.merge?.quoteId === quoteId && r.merge.state === "PENDING" && r.status === "OPEN",
    );

export function createMockDeals(ctx: StoreContext) {
  /** Where each deal's quote stands: its version and status move when a merge asks it to change. */
  const quotes = new Map<string, { version: number; status: string }>();
  const quoteOf = (quoteId: string) => {
    const known = quotes.get(quoteId) ?? { version: 1, status: "SENT" };
    quotes.set(quoteId, known);
    return known;
  };
  /** The project's deals as read from `addressId`. */
  const of = (project: ProjectRow, addressId: string | null): MockDeal[] => {
    const hasApproved = ctx
      .state()
      .designs.some((d) => d.projectId === project.id && d.status === "APPROVED");
    if (project.status !== "ACTIVE" || !hasApproved) return [];
    const quoteId = stableGuid(`deal:${project.id}`);
    const quote = quoteOf(quoteId);
    const address = quoteShippingAddresses().find((a) => a.defaultAddress) ?? null;
    const sameAddress = address !== null && address.addressId === addressId;
    return [
      {
        kind: "QUOTE",
        quoteId,
        quoteNumber: `QT-20261201-${String(900 + project.seq).padStart(4, "0")}`,
        quoteVersion: quote.version,
        status: quote.status,
        orderNumber: null,
        contractStatus: null,
        deliveryAddressId: address?.addressId ?? null,
        deliveryAddressLabel: address
          ? [address.line1, address.wardName, address.provinceName].join(", ")
          : null,
        mergeable: sameAddress,
        notMergeableReason: sameAddress ? null : "OTHER_ADDRESS",
        pendingMergeAsk: pendingOn(ctx, quoteId)?.id ?? null,
        baseQuoteId: null,
        supplementNumber: null,
      },
    ];
  };
  return {
    of,
    /** BE requestChangesForMerge: a SENT quote is asked to change for the customer; its version moves. */
    askedToChange(quoteId: string) {
      const quote = quoteOf(quoteId);
      quote.version += 1;
      if (quote.status === "SENT") quote.status = "CHANGES_REQUESTED";
    },
  };
}
export type MockDeals = ReturnType<typeof createMockDeals>;

/** 400 when a MERGE names no quote or no version (BE DesignProjectController.addQuoteRequestLines). */
export function readMergeDestination(
  destination: Record<string, unknown>,
): { quoteId: string; quoteVersion: number } | { refused: MockResult } {
  const { quoteId, quoteVersion } = destination;
  if (typeof quoteId !== "string" || !quoteId || typeof quoteVersion !== "number") {
    const fieldErrors: FieldError[] = [
      { field: "destination.quoteId", message: "the quote and its version", code: "NotNull" },
    ];
    return {
      refused: fail(400, "VALIDATION_FAILED", "Gộp báo giá cần mã báo giá và phiên bản.", {
        fieldErrors,
      }),
    };
  }
  return { quoteId, quoteVersion };
}

/** What `askMockMerge` writes, or the refusal BE would answer. */
export type MergePlan =
  | { refused: MockResult }
  | { unchanged: ProjectQuoteRequestRow }
  | {
      waiting: ProjectQuoteRequestRow | undefined;
      lines: Array<{ designId: string; cartons: number }>;
      designs: DesignRow[];
    };

/** BE askMerge, in its order: designs, approval, the waiting ask's address, conflicts, the quote. */
export function planMockMerge(
  ctx: StoreContext,
  deals: MockDeals,
  project: ProjectRow,
  asked: readonly LineAsk[],
  addressId: string | null,
  destination: { quoteId: string; quoteVersion: number },
  date: string | null,
): MergePlan {
  const deal = deals.of(project, addressId).find((d) => d.quoteId === destination.quoteId);
  if (!deal) return { refused: fail(404, "NOT_FOUND", "Quote not found") };
  const designs: DesignRow[] = [];
  for (const line of asked) {
    const design = ctx.find(line.designId);
    if (!design || design.projectId !== project.id)
      return { refused: fail(404, "NOT_FOUND", "Design not found") };
    designs.push(design);
  }
  const unapproved = designs.filter((d) => d.status !== "APPROVED").map((d) => d.id);
  if (unapproved.length)
    return {
      refused: fail(409, "DESIGN_NOT_APPROVED", "Chỉ gộp được bản thiết kế đã duyệt.", {
        details: { designIds: unapproved.toSorted() },
      }),
    };
  const waiting = pendingOn(ctx, destination.quoteId);
  if (waiting && (waiting.deliveryAddressId ?? null) !== addressId)
    return { refused: targetInvalid("OTHER_ADDRESS") };
  const planned = new Map((waiting?.lines ?? []).map((l) => [l.designId, l.cartons]));
  const conflicts: Record<string, unknown>[] = [];
  for (const [index, line] of asked.entries()) {
    const earlier = planned.get(line.designId);
    const choice = line.whenAlreadyAsked === "SEPARATE" ? undefined : line.whenAlreadyAsked;
    if (earlier !== undefined && !choice) {
      conflicts.push({
        index,
        designId: line.designId,
        designName: designs[index]?.name,
        where: "REQUEST",
        requestId: waiting?.id,
        quoteId: destination.quoteId,
        cartonsNow: earlier,
        cartonsAsked: line.cartons,
        choices: earlier + line.cartons <= MAX_CARTONS ? ["REPLACE", "ADD"] : ["REPLACE"],
      });
      continue;
    }
    const cartons =
      earlier !== undefined && choice === "ADD" ? earlier + line.cartons : line.cartons;
    if (cartons > MAX_CARTONS)
      return {
        refused: fail(400, "VALIDATION_FAILED", "Số thùng từ 1 đến 1.000.000.", {
          fieldErrors: [
            {
              field: `lines[${index}].cartons`,
              message: "Số thùng từ 1 đến 1.000.000.",
              code: "Max",
            },
          ],
        }),
      };
    planned.set(line.designId, cartons);
  }
  if (conflicts.length)
    return {
      refused: fail(
        409,
        "QUOTE_REQUEST_DESIGN_ALREADY_ASKED",
        "Thiết kế đã có trong yêu cầu gộp: chọn thay số thùng hoặc cộng thêm.",
        { details: { conflicts } },
      ),
    };
  const lines = [...planned].map(([designId, cartons]) => ({ designId, cartons }));
  if (
    waiting &&
    (date ?? waiting.desiredDeliveryDate) === waiting.desiredDeliveryDate &&
    waiting.lines.length === lines.length &&
    lines.every((l) =>
      waiting.lines.some((w) => w.designId === l.designId && w.cartons === l.cartons),
    )
  )
    return { unchanged: waiting };
  if (deal.quoteVersion !== destination.quoteVersion)
    return {
      refused: fail(409, "QUOTE_MERGE_TARGET_CHANGED", "Báo giá vừa thay đổi, hãy chọn lại.", {
        details: { quoteVersion: deal.quoteVersion },
      }),
    };
  if (!deal.mergeable)
    return { refused: targetInvalid(deal.notMergeableReason ?? "OTHER_ADDRESS") };
  return { waiting, lines, designs };
}

const targetInvalid = (reason: string) =>
  fail(409, "QUOTE_MERGE_TARGET_INVALID", "Báo giá này không nhận thêm sản phẩm lúc này.", {
    details: { reason },
  });
