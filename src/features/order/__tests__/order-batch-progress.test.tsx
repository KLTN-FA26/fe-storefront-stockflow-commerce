import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { mockOrderProgress } from "@/lib/api/mock-fixtures/order-progress";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { OrderProgressOverview } from "../components/order-progress-overview";
import { orderProgress } from "../lifecycle";
import { batchTitle, shownBatches, stageDetail, stageItems } from "../order-batch-progress";
import { getMyOrderProgress } from "../order-progress-api";
import { orderProgressDtoSchema } from "../order-progress-schemas";
import { orderId } from "./fixtures";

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
const derived = orderProgress("CONFIRMED", true);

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

  it("marks the customer's turn and a skipped stage", () => {
    expect(stageItems(second!)[1]).toMatchObject({ emphasis: true, state: "current" });
    expect(stageItems(first!)[1]).toMatchObject({ state: "skipped", label: "Thanh toán" });
  });

  it("shows no card for an answer without stages", () => {
    expect(shownBatches(parse({ orderId, batches: [] }))).toEqual([]);
    expect(shownBatches(null)).toEqual([]);
  });
});

describe("order progress overview", () => {
  const hero = { group: "CONFIRMED" as const, progress: derived, orderId };

  it("draws one row per batch with its window, a late dot and the customer's turn", async () => {
    answer(() => twoBatches);
    renderWithProviders(<OrderProgressOverview {...hero} />);
    const card = await screen.findByRole("region", { name: "Tiến độ theo đợt" });
    expect(within(card).getByText("Đợt 1")).toBeInTheDocument();
    expect(within(card).getByText("20/12/2026 – 24/12/2026")).toBeInTheDocument();
    expect(within(card).getAllByRole("img", { name: "Trễ hạn" })).toHaveLength(1);
    expect(within(card).getByText("Lượt của bạn")).toBeInTheDocument();
    // The batches replace the derived stepper.
    expect(screen.queryByRole("list", { name: "Tiến trình đơn hàng" })).not.toBeInTheDocument();
  });

  it("leaves the status box out beside the batches, unless it adds a reason", async () => {
    answer(() => twoBatches);
    const { unmount } = renderWithProviders(<OrderProgressOverview {...hero} group="SHIPPING" />);
    await screen.findByRole("region", { name: "Tiến độ theo đợt" });
    expect(screen.queryByRole("heading", { name: "Đang giao hàng" })).toBeNull();
    unmount();
    renderWithProviders(
      <OrderProgressOverview {...hero} group="SHIPPING" waitingHint="Chờ báo giá bổ sung" />,
    );
    await screen.findByRole("region", { name: "Tiến độ theo đợt" });
    expect(screen.getByText("Chờ báo giá bổ sung")).toBeInTheDocument();
  });

  it("holds the card's place while the batches are read, with no stepper to vanish", async () => {
    answer(() => twoBatches);
    renderWithProviders(<OrderProgressOverview {...hero} />);
    expect(screen.getByRole("status", { name: "Đang tải tiến độ" })).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Tiến trình đơn hàng" })).not.toBeInTheDocument();
    await screen.findByRole("region", { name: "Tiến độ theo đợt" });
    expect(screen.queryByRole("status", { name: "Đang tải tiến độ" })).not.toBeInTheDocument();
  });

  it("keeps the derived stepper when the BE has no progress (404)", async () => {
    answer(() => {
      throw new ApiError(404, "NOT_FOUND", "x");
    });
    renderWithProviders(<OrderProgressOverview {...hero} />);
    expect(await screen.findByRole("list", { name: "Tiến trình đơn hàng" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Tiến độ theo đợt" })).not.toBeInTheDocument();
  });

  it("keeps the derived stepper after a failed read", async () => {
    answer(() => {
      throw new ApiError(403, "FORBIDDEN", "x");
    });
    renderWithProviders(<OrderProgressOverview {...hero} />);
    expect(await screen.findByRole("list", { name: "Tiến trình đơn hàng" })).toBeInTheDocument();
  });

  it("does not ask for the batches of an order off the happy path", async () => {
    const get = answer(() => twoBatches);
    renderWithProviders(
      <OrderProgressOverview group="CANCELLED" progress={null} orderId={orderId} />,
    );
    await waitFor(() => expect(screen.getByRole("heading", { level: 2 })).toBeInTheDocument());
    expect(get).not.toHaveBeenCalled();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
});
