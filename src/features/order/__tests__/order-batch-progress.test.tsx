import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { mockOrderProgress } from "@/lib/api/mock-fixtures/order-progress";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { OrderProduction } from "../components/order-production-card";
import { batchTitle, shownBatches, stageDetail, stageItems } from "../order-batch-progress";
import { getMyOrderProgress } from "../order-progress-api";
import { orderProgressDtoSchema } from "../order-progress-schemas";
import { orderDtoSchema } from "../schemas";
import { beOrder, orderId } from "./fixtures";

/** OrderProgressService.CustomerProgress as Jackson writes it (non_null). */
const twoBatches = {
  orderId,
  orderNumber: "SO-20261201-0001",
  batches: [
    {
      batchId: "0b7d3c1e-0000-4000-8000-0000000000b1",
      seq: 1,
      windowStart: "2026-12-20",
      windowEnd: "2026-12-24",
      late: true,
      stages: [
        { key: "CONTRACT", state: "DONE", at: "2026-12-01T03:00:00Z", yourTurn: false },
        { key: "PAYMENT", state: "SKIPPED", yourTurn: false },
        {
          key: "PREPARING",
          state: "CURRENT",
          // As the BE: a current stage carries the day it began beside its expected day.
          at: "2026-12-05T03:00:00Z",
          expectedAt: "2026-12-18",
          yourTurn: false,
        },
        { key: "SHIPPING", state: "TODO", expectedAt: "2026-12-20", yourTurn: false },
        { key: "DELIVERED", state: "TODO", expectedAt: "2026-12-24", yourTurn: false },
      ],
    },
    {
      batchId: "0b7d3c1e-0000-4000-8000-0000000000b2",
      seq: 2,
      windowStart: "2027-01-05",
      windowEnd: "2027-01-05",
      late: false,
      stages: [
        { key: "CONTRACT", state: "DONE", at: "2026-12-01T03:00:00Z", yourTurn: false },
        {
          key: "PAYMENT",
          state: "CURRENT",
          at: "2026-12-01T03:00:00Z",
          expectedAt: "2026-12-28",
          yourTurn: true,
        },
        { key: "PREPARING", state: "TODO", yourTurn: false },
        { key: "SHIPPING", state: "TODO", yourTurn: false },
        { key: "DELIVERED", state: "TODO", yourTurn: false },
      ],
    },
  ],
};

const parse = (value: unknown) => orderProgressDtoSchema.parse(value);

function answer(read: () => unknown) {
  return vi.spyOn(api, "get").mockImplementation(async () => ({ data: await read() }));
}

beforeEach(() => signIn());
afterEach(() => {
  vi.restoreAllMocks();
  signOut();
});

describe("order progress by batch: API and schema", () => {
  it("reads the customer's own fulfillment endpoint", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValueOnce({ data: twoBatches });
    const result = await getMyOrderProgress(orderId);
    expect(get).toHaveBeenCalledWith(`/fulfillment/orders/me/${orderId}/progress`, {});
    expect(result?.batches).toHaveLength(2);
  });

  it("answers null for 404 (a DRAFT order, another customer's) and throws anything else", async () => {
    vi.spyOn(api, "get").mockRejectedValueOnce(new ApiError(404, "NOT_FOUND", "x"));
    await expect(getMyOrderProgress(orderId)).resolves.toBeNull();
    vi.spyOn(api, "get").mockRejectedValueOnce(new ApiError(500, "INTERNAL_ERROR", "x"));
    await expect(getMyOrderProgress(orderId)).rejects.toBeInstanceOf(ApiError);
  });

  it("reads the whole order (seq 0, no batchId) and an unknown stage as UNKNOWN", () => {
    const parsed = parse({
      orderId,
      batches: [
        { seq: 0, late: false, stages: [{ key: "LOADING", state: "WAITING", yourTurn: false }] },
      ],
    });
    expect(parsed.batches[0]?.seq).toBe(0);
    expect(parsed.batches[0]?.batchId).toBeUndefined();
    expect(parsed.batches[0]?.stages[0]).toMatchObject({ key: "UNKNOWN", state: "UNKNOWN" });
    expect(batchTitle(parsed.batches[0]!)).toBeNull();
  });

  it("parses the mock's answer", () => {
    const mock = parse(
      mockOrderProgress({
        orderId,
        statusGroup: "AWAITING_PAYMENT",
        placedAt: "2026-12-01T03:00:00Z",
      }),
    );
    expect(mock.batches[0]?.stages.map((s) => s.state)).toEqual([
      "DONE",
      "CURRENT",
      "TODO",
      "TODO",
      "TODO",
    ]);
    expect(mock.batches[0]?.stages[1]?.yourTurn).toBe(true);
    // The mock gives the current stage its start day as the BE does; the expected day is shown.
    expect(mock.batches[0]?.stages[1]?.at).toBeTruthy();
    expect(stageDetail(mock.batches[0]!.stages[1]!)).toMatch(/^Dự kiến /);
  });
});

describe("order progress by batch: stages", () => {
  const [first, second] = parse(twoBatches).batches;

  it("shows the day reached, else the day expected; nothing expected on a done or skipped stage", () => {
    expect(stageDetail(first!.stages[0]!)).toBe("01/12/2026");
    // A current stage's `at` is the day it began: never shown as if it were done.
    expect(stageDetail(first!.stages[2]!)).toBe("Dự kiến 18/12/2026");
    expect(stageDetail({ ...first!.stages[2]!, expectedAt: undefined })).toBeNull();
    expect(stageDetail({ ...first!.stages[1]!, expectedAt: "2026-12-02" })).toBeNull();
  });

  it("leaves out the papers that hold nothing up, and marks the one that waits for the customer", () => {
    // The payment holds the second delivery up; of the first one it is not asked, and the contract is behind both.
    expect(stageItems(second!)[0]).toMatchObject({
      label: "Thanh toán",
      emphasis: true,
      state: "current",
    });
    expect(stageItems(first!).map(({ label }) => label)).toEqual([
      "Sản xuất, chuẩn bị hàng",
      "Vận chuyển",
      "Nhận hàng",
    ]);
  });

  it("does not say of goods on the road that they have come", () => {
    // OrderProgressSteps: SHIPPING is over once the driver is on the way, and DELIVERED runs until the goods are taken in.
    const at = "2026-12-20T03:00:00Z";
    const said = (delivered: "CURRENT" | "DONE") =>
      stageItems({
        ...first!,
        stages: [
          { key: "PREPARING", state: "DONE", at, yourTurn: false },
          { key: "SHIPPING", state: "DONE", at, yourTurn: false },
          { key: "DELIVERED", state: delivered, at, yourTurn: false },
        ],
      }).map(({ label, state }) => `${label}: ${state}`);
    expect(said("CURRENT")).toEqual([
      "Sản xuất, chuẩn bị hàng: done",
      "Đã rời kho: done",
      "Nhận hàng: current",
    ]);
    expect(said("DONE").at(-1)).toBe("Đã giao: done");
  });

  it("shows no card for an answer without stages", () => {
    expect(shownBatches(parse({ orderId, batches: [] }))).toEqual([]);
    expect(shownBatches(null)).toEqual([]);
  });
});

describe("the production sheet: how far each delivery has come", () => {
  const order = orderDtoSchema.parse(beOrder);
  const calledOff = orderDtoSchema.parse({
    ...beOrder,
    status: "CANCELLED",
    statusGroup: "CANCELLED",
  });
  const card = () => screen.findByRole("region", { name: "Tiến độ theo đợt" });

  it("draws one row per batch with its window, a late dot and the customer's turn", async () => {
    answer(() => twoBatches);
    renderWithProviders(<OrderProduction order={order} />);
    const batches = within(await card());
    expect(batches.getByText("Đợt 1")).toBeInTheDocument();
    expect(batches.getByText("20/12 – 24/12/2026")).toBeInTheDocument();
    expect(batches.getByText("Đợt 2")).toBeInTheDocument();
    expect(batches.getAllByRole("img", { name: "Trễ hạn" })).toHaveLength(1);
    expect(batches.getAllByText("Chờ Quý khách")).toHaveLength(1);
  });

  it("holds the card's place while the batches are read", async () => {
    answer(() => twoBatches);
    renderWithProviders(<OrderProduction order={order} />);
    expect(screen.getByRole("status", { name: "Đang tải tiến độ" })).toBeInTheDocument();
    await card();
    expect(screen.queryByRole("status", { name: "Đang tải tiến độ" })).not.toBeInTheDocument();
  });

  it.each([
    ["the BE has no progress for the order", new ApiError(404, "NOT_FOUND", "x")],
    ["it could not be read", new ApiError(403, "FORBIDDEN", "x")],
  ])("still names the printed goods when %s, with no empty card", async (_, refusal) => {
    answer(() => {
      throw refusal;
    });
    renderWithProviders(<OrderProduction order={order} />);
    await waitFor(() =>
      expect(screen.queryByRole("status", { name: "Đang tải tiến độ" })).not.toBeInTheDocument(),
    );
    expect(screen.getAllByRole("listitem")).toHaveLength(order.lines.length);
    expect(screen.queryByRole("region", { name: "Tiến độ theo đợt" })).not.toBeInTheDocument();
  });

  it("promises no printing of an order that was called off, and does not ask for its batches", () => {
    const get = answer(() => twoBatches);
    renderWithProviders(<OrderProduction order={calledOff} />);
    expect(screen.getByRole("region", { name: "Sản xuất" })).toBeInTheDocument();
    expect(screen.getByText("Đơn đã hủy nên không sản xuất.")).toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
});

describe("the production sheet: where the printing of a line stands", () => {
  type Said = NonNullable<(typeof beOrder.lines)[number]["production"]> | undefined;
  /** One printed line of 1.000 pieces, as the BE sends it at that state of the order. */
  const orderOf = (status: string, statusGroup: string, production?: Said | object) =>
    orderDtoSchema.parse({
      ...beOrder,
      status,
      statusGroup,
      lines: [{ ...beOrder.lines[1], quantity: 1_000, production }],
    });
  const notStarted = { state: "NOT_STARTED", goodQuantity: 0 };
  beforeEach(() => {
    answer(() => ({ orderId, batches: [] }));
  });

  // CustomerOrdersService#production says NOT_STARTED until the order is released to the warehouse.
  it.each([
    ["CONFIRMED", "CONFIRMED", "Chưa bắt đầu sản xuất"],
    ["AWAITING_STOCK", "AWAITING_STOCK", "Đang sản xuất"],
    ["IN_PRODUCTION", "IN_PRODUCTION", "Đang sản xuất"],
  ])("%s: %s says “%s”, the BE having counted nothing yet", (status, group, says) => {
    renderWithProviders(<OrderProduction order={orderOf(status, group, notStarted)} />);
    expect(screen.getByText(says)).toBeInTheDocument();
    expect(screen.getByText("1.000 cái")).toBeInTheDocument();
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
  });

  it("says nothing of an order on hold: what it was at before is not told", () => {
    renderWithProviders(<OrderProduction order={orderOf("ON_HOLD", "UNDER_REVIEW", notStarted)} />);
    expect(screen.queryByText(/sản xuất$/)).not.toBeInTheDocument();
    expect(screen.getByText("1.000 cái")).toBeInTheDocument();
  });

  it("counts the good pieces while only some of them are made", () => {
    renderWithProviders(
      <OrderProduction
        order={orderOf("IN_PRODUCTION", "IN_PRODUCTION", {
          state: "IN_PROGRESS",
          goodQuantity: 400,
        })}
      />,
    );
    expect(screen.getByText("400/1.000 cái đạt")).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: /^Tiến độ sản xuất / })).toHaveAttribute(
      "aria-valuenow",
      "400",
    );
  });

  it("is over once the order was released, whether or not an older BE says so of the line", () => {
    const done = { state: "DONE", goodQuantity: 1_000 };
    const { unmount } = renderWithProviders(
      <OrderProduction order={orderOf("PACKED", "PREPARING", done)} />,
    );
    expect(screen.getByText("Đã sản xuất xong")).toBeInTheDocument();
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
    unmount();
    renderWithProviders(<OrderProduction order={orderOf("DELIVERED", "DELIVERED")} />);
    expect(screen.getByText("Đã sản xuất xong")).toBeInTheDocument();
  });

  // CustomerOrdersService#production answers so for a line ordered by the SKU of an approved design.
  it.each([
    ["AWAITING_STOCK", "AWAITING_STOCK", "Đang sản xuất"],
    ["DELIVERED", "DELIVERED", "Đã sản xuất xong"],
  ])("%s: a line of a design said to need no printing says “%s”", (status, group, says) => {
    const order = orderOf(status, group, { state: "NOT_REQUIRED", goodQuantity: 0 });
    const lines = order.lines.map((line) => ({ ...line, designName: "Ly nhựa Noel" }));
    renderWithProviders(<OrderProduction order={{ ...order, lines }} />);
    expect(screen.getByText(says)).toBeInTheDocument();
    expect(screen.queryByText(/không phải in/)).not.toBeInTheDocument();
  });

  it.each([
    ["CONFIRMED", "CONFIRMED"],
    ["DELIVERED", "DELIVERED"],
  ])("does not speak of printing stock goods (%s)", (status, group) => {
    renderWithProviders(
      <OrderProduction
        order={orderOf(status, group, { state: "NOT_REQUIRED", goodQuantity: 0 })}
      />,
    );
    expect(screen.getByText("Các mặt hàng của đơn này có sẵn, không phải in.")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /mẫu in/ })).not.toBeInTheDocument();
  });
});
