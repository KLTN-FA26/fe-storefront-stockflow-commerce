import { vnDateOf } from "@/features/product-design/quote-request-rules";

import { quoteShippingAddresses } from "./customer-addresses";
import { invalidQuoteAddress, readQuoteAddress, resolveMockAsked } from "./design-quote-options";
import { asRecord, fail, ok, projectNotFound, stableGuid } from "./design-rows";
import { readBatchCount, readDesiredDates, sameDates } from "./design-quote-dates";
import { createMockDeals, planMockMerge, readMergeDestination } from "./design-store-merge";
import { emitMockChatEvent } from "./wf02";

import type {
  DesignRow,
  FieldError,
  MockResult,
  ProjectQuoteRequestRow,
  ProjectRow,
} from "./design-rows";
import type { AskedDates } from "./design-quote-dates";
import type { StoreContext } from "./design-store-context";

/**
 * A project's quote requests, the BE's way (docs 12 §4.8, §4.11; BE PR #560 — only a project asks a
 * quote: `POST/GET /designs/{id}/quote-requests` are gone, so the mock has no route for them and
 * answers 404):
 *  - `cartons` 1 to 1,000,000 (400 `VALIDATION_FAILED` on `lines[i].cartons`); a desired date, if
 *    any, not before today in Vietnam (`FutureOrPresent`, on `desiredDeliveryDate`);
 *  - a line names a design of the project waiting for review, returned, or approved; a draft never
 *    sent is 409 `DESIGN_NOT_APPROVED` with `details.designIds`. A closed project asks over approved
 *    designs only, on every line kept or added: anything else is 409 `DESIGN_PROJECT_ARCHIVED` with
 *    `details.designIds`;
 *  - one OPEN request per project. `quote-request-lines` ADDS: a design already on it takes the
 *    cartons sent, every other line stays, a date left out keeps the request's; 201 a new request,
 *    200 added, 200 unchanged when it already asks exactly that (nothing written, nobody told);
 *  - `quote-requests` REPLACES every line (a line left out is dropped; `lines: []` closes it), with
 *    the date (left out: none). `version` is only read with its `requestId` (400 without), a stale
 *    one is 409 `CONFLICT`; a request Sales quoted is 409 `QUOTE_REQUEST_ALREADY_QUOTED`, one
 *    closed otherwise 409 `DESIGN_QUOTE_REQUEST_CLOSED`;
 *  - `version` moves with every change of the request or of its lines; a new request starts at 0;
 *  - a deleted draft leaves the open request (`dropFromOpenQuote`); one left with no line closes.
 * After every ask that changed something the chat mock is told (`emitMockChatEvent`), with the card
 * payload of plan §B.7.2, as the BE posts its card after commit.
 */

/** BE `QuoteRequestRules.MAX_CARTONS`. */
const MAX_CARTONS = 1_000_000;
/** BE `@Size(max = 20)` on a request's `lines`. */
const MAX_LINES = 20;

/** The one mock customer, as a request names it (mock only). */
const MOCK_CUSTOMER = {
  id: stableGuid("customer:USER-CUS-0010"),
  name: "Khách hàng mẫu",
  userId: stableGuid("user:USER-CUS-0010"),
};

const invalidFields = (fieldErrors: FieldError[], message = "Dữ liệu không hợp lệ.") =>
  fail(400, "VALIDATION_FAILED", message, { fieldErrors });
const malformed = () => fail(400, "MALFORMED_REQUEST", "Không đọc được nội dung yêu cầu.");

const CARTONS_RANGE = "Số thùng từ 1 đến 1.000.000.";
const DATE_PAST = "Ngày giao mong muốn phải từ hôm nay trở đi.";

/** Bean validation of `@Min(1) @Max(1000000) int cartons`: a missing number is 0. */
function cartonsError(value: unknown, field: string): FieldError | "malformed" | null {
  const cartons = value === undefined || value === null ? 0 : value;
  if (typeof cartons !== "number" || !Number.isInteger(cartons)) return "malformed";
  if (cartons < 1) return { field, message: CARTONS_RANGE, code: "Min" };
  if (cartons > MAX_CARTONS) return { field, message: CARTONS_RANGE, code: "Max" };
  return null;
}

const isLocalDate = (value: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));

/** A `LocalDate` or none; an unreadable one is a 400 `MALFORMED_REQUEST`, as Jackson's. */
function readDate(value: unknown): string | null | "malformed" {
  if (value === undefined || value === null) return null;
  return typeof value === "string" && isLocalDate(value) ? value : "malformed";
}

/** A design whatever its status: a request outlives its deleted draft. */
const designOf = (ctx: StoreContext, id: string) => ctx.state().designs.find((d) => d.id === id);

const customerSkuOf = (design: DesignRow | undefined) =>
  design?.status === "APPROVED" ? (design.approval?.skuCode ?? null) : null;

/** `DesignProjectQuoteRequestResponse`: the lines sorted by design id, as the BE answers them. */
function projectView(ctx: StoreContext, row: ProjectQuoteRequestRow, project: ProjectRow) {
  const lines = row.lines
    .toSorted((a, b) => a.designId.localeCompare(b.designId))
    .map((line) => {
      const design = designOf(ctx, line.designId);
      return {
        designId: line.designId,
        designName: design?.name ?? "",
        designStatus: design?.status ?? "ARCHIVED",
        customerSku: customerSkuOf(design),
        returnReason: design?.status === "DRAFT" ? (design.lastReturn?.reason ?? null) : null,
        cartons: line.cartons,
        alreadyOn: row.quote
          ? [
              {
                where: "QUOTE",
                quoteId: row.quote.id,
                number: row.quote.number,
                cartons: line.cartons,
              },
            ]
          : [],
      };
    });
  return {
    id: row.id,
    projectId: row.projectId,
    projectName: project.name,
    customerId: MOCK_CUSTOMER.id,
    customerName: MOCK_CUSTOMER.name,
    deliveryAddressId: row.deliveryAddressId ?? null,
    deliveryAddressLabel: quoteShippingAddresses().find(
      (a) => a.addressId === row.deliveryAddressId,
    )?.line1
      ? (() => {
          const a = quoteShippingAddresses().find((a) => a.addressId === row.deliveryAddressId);
          return a ? [a.line1, a.wardName, a.provinceName].join(", ") : null;
        })()
      : null,
    desiredDeliveryDate: row.desiredDeliveryDate,
    ...(row.desiredDeliveryDates?.length ? { desiredDeliveryDates: row.desiredDeliveryDates } : {}),
    ...(row.desiredBatchCount != null ? { desiredBatchCount: row.desiredBatchCount } : {}),
    requestedBy: MOCK_CUSTOMER.userId,
    requestedAt: row.requestedAt,
    status: row.status,
    version: row.version,
    approvedCount: lines.filter((line) => line.designStatus === "APPROVED").length,
    lineCount: lines.length,
    closedAt: row.closedAt,
    closedBy: row.closedBy,
    closedOutcome: row.closedOutcome,
    ...(row.quote ? { quoteId: row.quote.id, quoteNumber: row.quote.number } : {}),
    lines,
    merge: row.merge ?? null,
  };
}

/** The project-scope card (plan §B.7.2): `status`, not `requestStatus`; a line's null SKU is left out. */
function tellProjectAsked(
  ctx: StoreContext,
  row: ProjectQuoteRequestRow,
  project: ProjectRow,
  created: boolean,
) {
  const view = projectView(ctx, row, project);
  try {
    emitMockChatEvent({
      type: "PROJECT_QUOTE_REQUESTED",
      created,
      payload: {
        scope: "PROJECT",
        requestId: view.id,
        projectId: view.projectId,
        projectName: view.projectName,
        status: view.status,
        merge: row.merge
          ? {
              state: row.merge.state,
              quoteNumber: row.merge.quoteNumber,
              intoQuoteNumber: null,
              declineReason: row.merge.declineReason,
            }
          : null,
        outcome:
          row.merge?.state === "ABSORBED"
            ? "MERGED"
            : row.status === "CLOSED"
              ? row.closedOutcome === "CLOSED_BY_STAFF"
                ? "CLOSED_BY_STAFF"
                : "CLOSED"
              : null,
        deliveryAddressId: view.deliveryAddressId,
        deliveryAddressLabel: view.deliveryAddressLabel,
        desiredDeliveryDate: view.desiredDeliveryDate,
        ...(view.desiredDeliveryDates ? { desiredDeliveryDates: view.desiredDeliveryDates } : {}),
        requestedAt: view.requestedAt,
        lines: view.lines.map(({ customerSku, returnReason: _reason, ...line }) =>
          customerSku ? { ...line, customerSku } : line,
        ),
      },
    });
  } catch (error) {
    // A listener that throws must not undo an ask that is saved.
    console.error("[mock-design] The chat mock failed on a quote request event.", error);
  }
}

type LineAsk = {
  designId: string;
  cartons: number;
  whenAlreadyAsked?: "REPLACE" | "ADD" | "SEPARATE";
};

/** The bean validation of a request's `lines` (`min` 1 for an add, 0 for an edit), each design once. */
function readLines(value: unknown, min: 0 | 1): { lines: LineAsk[] } | { refused: MockResult } {
  if (!Array.isArray(value) || value.length < min || value.length > MAX_LINES) {
    return {
      refused: invalidFields([
        { field: "lines", message: `Chọn từ ${min} đến ${MAX_LINES} thiết kế.`, code: "Size" },
      ]),
    };
  }
  const errors: FieldError[] = [];
  const lines: LineAsk[] = [];
  for (const [index, raw] of value.entries()) {
    const { designId, cartons, whenAlreadyAsked } = asRecord(raw);
    if (
      whenAlreadyAsked != null &&
      whenAlreadyAsked !== "REPLACE" &&
      whenAlreadyAsked !== "ADD" &&
      whenAlreadyAsked !== "SEPARATE"
    )
      return { refused: malformed() };
    const wrong = cartonsError(cartons, `lines[${index}].cartons`);
    if (wrong === "malformed") return { refused: malformed() };
    if (wrong) errors.push(wrong);
    if (typeof designId !== "string" || !designId) {
      errors.push({
        field: `lines[${index}].designId`,
        message: "Chưa chọn thiết kế.",
        code: "NotNull",
      });
    }
    lines.push({
      designId: String(designId),
      cartons: Number(cartons),
      ...(whenAlreadyAsked ? { whenAlreadyAsked } : {}),
    });
  }
  if (errors.length) return { refused: invalidFields(errors) };
  if (new Set(lines.map((line) => line.designId)).size !== lines.length) {
    return {
      refused: fail(400, "VALIDATION_FAILED", "Mỗi thiết kế chỉ chọn một lần trong yêu cầu."),
    };
  }
  return { lines };
}

/**
 * The dates of a request's body: none, or today in Vietnam or later; with `desiredDeliveryDates`
 * (kế hoạch 2 §C) the list sorted, its first date being `desiredDeliveryDate`.
 */
function readAskedDate(
  raw: Record<string, unknown>,
  today: string,
): AskedDates | { refused: MockResult } {
  const list = readDesiredDates(raw.desiredDeliveryDates, today, isLocalDate);
  if (list === "malformed") return { refused: malformed() };
  if ("errors" in list) return { refused: invalidFields(list.errors) };
  const count = readBatchCount(raw.desiredBatchCount, list.dates);
  if ("error" in count) return { refused: invalidFields([count.error]) };
  const batchCount = count.count;
  if (list.dates.length > 0) return { date: list.dates[0] ?? null, dates: list.dates, batchCount };
  const date = readDate(raw.desiredDeliveryDate);
  if (date === "malformed") return { refused: malformed() };
  if (date !== null && date < today) {
    return {
      refused: invalidFields(
        [{ field: "desiredDeliveryDate", message: DATE_PAST, code: "FutureOrPresent" }],
        DATE_PAST,
      ),
    };
  }
  return { date, dates: [], batchCount };
}

/** A design that can be a line (BR-25): waiting for review, returned, or approved. */
const mayBeAsked = (design: DesignRow) =>
  design.status === "APPROVED" ||
  design.status === "PENDING_REVIEW" ||
  design.status === "SALES_REVIEW" ||
  (design.status === "DRAFT" && design.lastReturn !== null);

/**
 * The designs of `lines` as the BE checks them: each the project's (404), none a draft never sent
 * (409 `DESIGN_NOT_APPROVED`), and in a closed project every one of `kept` and `lines` approved
 * (409 `DESIGN_PROJECT_ARCHIVED`). Both refusals name the designs in `details.designIds`.
 */
function checkDesigns(
  ctx: StoreContext,
  project: ProjectRow,
  lines: readonly LineAsk[],
  kept: readonly LineAsk[],
  batchIds: readonly string[] = [],
): { designs: DesignRow[] } | { refused: MockResult } {
  const designs: DesignRow[] = [];
  for (const line of lines) {
    const design = ctx.find(line.designId);
    if (!design || design.projectId !== project.id) {
      return { refused: fail(404, "NOT_FOUND", "Design not found") };
    }
    designs.push(design);
  }
  const drafts = designs
    .filter((design) => !mayBeAsked(design) && !batchIds.includes(design.id))
    .map((design) => design.id);
  if (drafts.length) {
    return {
      refused: fail(
        409,
        "DESIGN_NOT_APPROVED",
        "Bản nháp chưa gửi duyệt nên chưa yêu cầu báo giá được. Hãy gửi duyệt bản này trước.",
        { details: { designIds: drafts } },
      ),
    };
  }
  if (project.status !== "ACTIVE") {
    const named = new Set([...kept, ...lines].map((line) => line.designId));
    const notApproved = [...named].filter((id) => designOf(ctx, id)?.status !== "APPROVED");
    if (notApproved.length) {
      return {
        refused: fail(
          409,
          "DESIGN_PROJECT_ARCHIVED",
          "Dự án đã đóng: chỉ yêu cầu báo giá được cho bản đã duyệt.",
          { details: { designIds: notApproved } },
        ),
      };
    }
  }
  return { designs };
}

const sameLines = (had: readonly LineAsk[], lines: readonly LineAsk[]) =>
  had.length === lines.length &&
  lines.every((line) =>
    had.some((was) => was.designId === line.designId && was.cartons === line.cartons),
  );

/** A deleted draft leaves the open requests it is a line of; one left with no line closes. */
export function dropFromOpenQuote(ctx: StoreContext, designId: string): void {
  for (const request of ctx.state().projectQuoteRequests) {
    if (request.status !== "OPEN") continue;
    if (!request.lines.some((line) => line.designId === designId)) continue;
    request.lines = request.lines.filter((line) => line.designId !== designId);
    request.version += 1;
    if (request.lines.length === 0) {
      request.status = "CLOSED";
      request.closedAt = ctx.stamp();
      request.closedBy = null;
    }
  }
}

export function createQuoteOps(ctx: StoreContext) {
  const today = () => vnDateOf(ctx.now());
  const deals = createMockDeals(ctx);
  const openOf = (projectId: string, addressId: string | null) =>
    ctx
      .state()
      .projectQuoteRequests.find(
        (r) =>
          r.projectId === projectId &&
          r.status === "OPEN" &&
          r.merge?.state !== "PENDING" &&
          (r.deliveryAddressId ?? null) === addressId,
      );

  /** Opens a request (version 0) on the project. */
  function opened(
    projectId: string,
    when: AskedDates,
    deliveryAddressId: string | null,
  ): ProjectQuoteRequestRow {
    const request: ProjectQuoteRequestRow = {
      id: ctx.newId(),
      projectId,
      deliveryAddressId,
      desiredDeliveryDate: when.date,
      desiredDeliveryDates: when.dates,
      desiredBatchCount: when.batchCount,
      status: "OPEN",
      version: 0,
      requestedAt: ctx.stamp(),
      closedAt: null,
      closedBy: null,
      closedOutcome: null,
      lines: [],
    };
    ctx.state().projectQuoteRequests.push(request);
    return request;
  }

  /** History rows of a change (each design asked, the project's row), then saved and told. */
  async function asked(
    project: ProjectRow,
    request: ProjectQuoteRequestRow,
    designs: readonly DesignRow[],
    lines: readonly LineAsk[],
    created: boolean,
  ): Promise<MockResult> {
    for (const [index, design] of designs.entries()) {
      const cartons = lines[index]!.cartons;
      const date = request.desiredDeliveryDate;
      ctx.record(
        design,
        "QUOTE_REQUESTED",
        `${cartons} carton(s)${date ? `, delivery by ${date}` : ""}, project request ${request.id}`,
        design.version,
      );
    }
    const note = lines.map((line) => `${line.designId} x${line.cartons}`).join(", ");
    ctx.recordProject(
      project,
      "PROJECT_QUOTE_REQUESTED",
      `Request ${request.id}${created ? "" : " asked again"}: ${note}`,
    );
    await ctx.persist();
    tellProjectAsked(ctx, request, project, created);
    return ok(projectView(ctx, request, project), created ? 201 : 200);
  }

  return {
    /** POST /design-projects/{id}/quote-request-lines: adds to the open request, or opens one. */
    async addLines(
      id: string,
      body: unknown,
      batchIds: readonly string[] = [],
    ): Promise<MockResult> {
      const raw = asRecord(body);
      const read = readLines(raw.lines, 1);
      if ("refused" in read) return read.refused;
      const when = readAskedDate(raw, today());
      if ("refused" in when) return when.refused;
      const project = ctx.findProject(id);
      if (!project) return projectNotFound();
      const address = readQuoteAddress(raw);
      if ("refused" in address) return address.refused;
      const destination = asRecord(raw.destination);
      if (destination.kind === "MERGE") {
        // Flow audit §4.3, BE askMerge (`design-store-merge.ts`).
        const target = readMergeDestination(destination);
        if ("refused" in target) return target.refused;
        const plan = planMockMerge(ctx, deals, project, read.lines, address.id, target, when.date);
        if ("refused" in plan) return plan.refused;
        if ("unchanged" in plan) return ok(projectView(ctx, plan.unchanged, project), 200);
        deals.askedToChange(target.quoteId);
        const request = plan.waiting ?? opened(id, when, address.id);
        request.merge ??= { quoteId: target.quoteId, quoteNumber: null, state: "PENDING" };
        request.lines = plan.lines;
        // BE askMerge: a date left out keeps the waiting ask's.
        if (plan.waiting && when.date !== null) {
          request.desiredDeliveryDate = when.date;
          request.desiredDeliveryDates = when.dates;
          request.desiredBatchCount = when.batchCount;
        }
        request.version += plan.waiting ? 1 : 0;
        return asked(project, request, plan.designs, read.lines, !plan.waiting);
      }
      const open =
        typeof raw.requestId === "string"
          ? ctx
              .state()
              .projectQuoteRequests.find((r) => r.id === raw.requestId && r.projectId === id)
          : openOf(id, address.id);
      const checked = checkDesigns(ctx, project, read.lines, open?.lines ?? [], batchIds);
      if ("refused" in checked) return checked.refused;

      const resolution = resolveMockAsked(open, read.lines);
      if ("refused" in resolution) return resolution.refused;
      const resolved = resolution.lines;
      if (open) {
        const merged = [
          ...open.lines.map((line) => resolved.find((n) => n.designId === line.designId) ?? line),
          ...resolved.filter((line) => !open.lines.some((had) => had.designId === line.designId)),
        ];
        // A date left out (neither field) keeps the request's dates.
        const kept =
          raw.desiredDeliveryDate === undefined &&
          raw.desiredDeliveryDates === undefined &&
          raw.desiredBatchCount === undefined;
        const date = kept ? open.desiredDeliveryDate : when.date;
        const dates = kept ? (open.desiredDeliveryDates ?? []) : when.dates;
        const batchCount = kept ? (open.desiredBatchCount ?? null) : when.batchCount;
        // Asked again exactly: the request as it is, written by nobody and told to nobody.
        if (
          sameLines(open.lines, merged) &&
          date === open.desiredDeliveryDate &&
          sameDates(open.desiredDeliveryDates, dates) &&
          batchCount === (open.desiredBatchCount ?? null)
        ) {
          return ok(projectView(ctx, open, project), 200);
        }
        open.lines = merged;
        open.desiredDeliveryDate = date;
        open.desiredDeliveryDates = dates;
        open.desiredBatchCount = batchCount;
        open.version += 1;
        return asked(project, open, checked.designs, read.lines, false);
      }
      const request = opened(id, when, address.id);
      request.lines = read.lines;
      return asked(project, request, checked.designs, read.lines, true);
    },

    /**
     * POST /design-projects/{id}/quote-requests: the customer's edit of the open request (every
     * line kept, the date), checked against `requestId` and `version` when sent; opens one when none
     * is open and no `requestId` is named (the old behaviour).
     */
    async replace(id: string, body: unknown): Promise<MockResult> {
      const raw = asRecord(body);
      const { requestId, version } = raw;
      if (
        version !== undefined &&
        version !== null &&
        (typeof requestId !== "string" || !requestId)
      ) {
        return invalidFields([
          {
            field: "requestId",
            message: "requestId là bắt buộc khi gửi version.",
            code: "NotNull",
          },
        ]);
      }
      const read = readLines(raw.lines, 0);
      if ("refused" in read) return read.refused;
      const when = readAskedDate(raw, today());
      if ("refused" in when) return when.refused;
      const project = ctx.findProject(id);
      if (!project) return projectNotFound();

      const address = readQuoteAddress(raw);
      if ("refused" in address) return address.refused;
      const open =
        typeof raw.requestId === "string"
          ? ctx
              .state()
              .projectQuoteRequests.find((r) => r.id === raw.requestId && r.projectId === id)
          : openOf(id, address.id);
      if (typeof requestId === "string" && requestId) {
        const named = ctx
          .state()
          .projectQuoteRequests.find((r) => r.id === requestId && r.projectId === id);
        if (!named) return fail(404, "NOT_FOUND", "Quote request not found");
        if (raw.deliveryAddressId != null && raw.deliveryAddressId !== named.deliveryAddressId)
          return invalidQuoteAddress();
        if (named.status !== "OPEN" && named.closedOutcome === "QUOTED") {
          return fail(
            409,
            "QUOTE_REQUEST_ALREADY_QUOTED",
            "Sale đã lập báo giá cho yêu cầu này, không sửa được nữa.",
          );
        }
        if (named.status !== "OPEN") {
          return fail(409, "DESIGN_QUOTE_REQUEST_CLOSED", "Yêu cầu báo giá này đã đóng.");
        }
        if (typeof version === "number" && version !== named.version) {
          return fail(409, "CONFLICT", "Yêu cầu báo giá đã thay đổi. Hãy tải lại.");
        }
      }
      if (!open && read.lines.length === 0) {
        return invalidFields([
          { field: "lines", message: "Chọn từ 1 đến 20 thiết kế.", code: "Size" },
        ]);
      }
      const checked = checkDesigns(ctx, project, read.lines, []);
      if ("refused" in checked) return checked.refused;

      if (open) {
        if (
          sameLines(open.lines, read.lines) &&
          open.desiredDeliveryDate === when.date &&
          sameDates(open.desiredDeliveryDates, when.dates) &&
          (open.desiredBatchCount ?? null) === when.batchCount
        ) {
          return ok(projectView(ctx, open, project), 200);
        }
        open.version += 1;
        if (read.lines.length === 0) {
          // BE `emptied`: closed by nobody, and it keeps what it asked for.
          open.status = "CLOSED";
          open.closedAt = ctx.stamp();
          open.closedBy = null;
        } else {
          open.lines = read.lines;
          open.desiredDeliveryDate = when.date;
          open.desiredDeliveryDates = when.dates;
          open.desiredBatchCount = when.batchCount;
        }
        return asked(project, open, checked.designs, read.lines, false);
      }
      const request = opened(id, when, address.id);
      request.lines = read.lines;
      return asked(project, request, checked.designs, read.lines, true);
    },

    /**
     * Mock only (the back office's `POST /design-project-quote-requests/{id}/quote`): Sales draw the
     * quote, and the request closes as `QUOTED`.
     */
    async simulateQuoted(requestId: string): Promise<MockResult> {
      const request = ctx.state().projectQuoteRequests.find((r) => r.id === requestId);
      if (!request) return fail(404, "NOT_FOUND", "Quote request not found");
      if (request.status !== "OPEN") {
        return fail(409, "DESIGN_QUOTE_REQUEST_CLOSED", "Yêu cầu báo giá này đã đóng.");
      }
      request.status = "CLOSED";
      request.closedOutcome = "QUOTED";
      request.closedAt = ctx.stamp();
      request.closedBy = stableGuid("user:mock-sales");
      request.version += 1;
      await ctx.persist();
      const project = ctx.findProject(request.projectId);
      return project ? ok(projectView(ctx, request, project)) : projectNotFound();
    },

    async options(id: string, deliveryAddressId?: string): Promise<MockResult> {
      const project = ctx.findProject(id);
      if (!project) return projectNotFound();
      const address = readQuoteAddress({ deliveryAddressId });
      if ("refused" in address) return address.refused;
      const selected = quoteShippingAddresses().find((a) => a.addressId === address.id);
      const open = openOf(id, address.id);
      return ok({
        project: { id: project.id, name: project.name, status: project.status },
        deliveryAddress: {
          id: address.id,
          label: selected
            ? [selected.line1, selected.wardName, selected.provinceName].join(", ")
            : null,
        },
        openRequest: open ? projectView(ctx, open, project) : null,
        deals: deals.of(project, address.id),
        designs: ctx
          .state()
          .designs.filter((d) => d.projectId === id && d.status === "APPROVED")
          .map((d) => ({
            designId: d.id,
            name: d.name,
            customerSku: customerSkuOf(d),
            status: d.status,
            // BE options: ordinary requests and pending merge asks both hold their designs.
            alreadyOn: ctx
              .state()
              .projectQuoteRequests.filter((r) => r.projectId === id && r.status === "OPEN")
              .flatMap((r) =>
                r.lines
                  .filter((l) => l.designId === d.id)
                  .map((l) => ({
                    where: r.merge?.state === "PENDING" ? "MERGE_ASK" : "REQUEST",
                    requestId: r.id,
                    ...(r.merge?.state === "PENDING" ? { quoteId: r.merge.quoteId } : {}),
                    cartons: l.cartons,
                  })),
              ),
          })),
      });
    },

    /** POST /design-project-quote-requests/{id}/merge-withdrawal `{mode}` (flow audit §4.5). */
    async withdrawMerge(requestId: string, body: unknown): Promise<MockResult> {
      const request = ctx.state().projectQuoteRequests.find((r) => r.id === requestId);
      const project = request ? ctx.findProject(request.projectId) : undefined;
      if (!request || !project) return fail(404, "NOT_FOUND", "Quote request not found");
      if (request.merge?.state !== "PENDING" || request.status !== "OPEN")
        return fail(409, "QUOTE_MERGE_ASK_NOT_PENDING", "Yêu cầu gộp này không còn chờ xử lý.");
      const separate = asRecord(body).mode === "SEPARATE";
      if (separate && openOf(request.projectId, request.deliveryAddressId ?? null))
        return fail(409, "QUOTE_REQUEST_DESIGN_ALREADY_ASKED", "Địa chỉ đã có yêu cầu mở.", {
          details: { reason: "SAME_ADDRESS_HAS_ONE_REQUEST" },
        });
      request.merge = { ...request.merge, state: "WITHDRAWN" };
      if (!separate) {
        request.status = "CLOSED";
        request.closedAt = ctx.stamp();
      }
      request.version += 1;
      await ctx.persist();
      return ok(projectView(ctx, request, project));
    },

    /** GET /design-projects/{id}/quote-requests: newest first, a closed project's too. */
    async listProject(id: string): Promise<MockResult> {
      const project = ctx.findProject(id);
      if (!project) return projectNotFound();
      const rows = ctx.state().projectQuoteRequests.filter((r) => r.projectId === id);
      return ok(rows.toReversed().map((row) => projectView(ctx, row, project)));
    },
  };
}
