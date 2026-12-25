import { screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { OrderShippingSheet } from "../components/order-shipping-sheet";
import { batchesToCome } from "../contract-labels";
import { contractDtoSchema, deliveryScheduleDtoSchema } from "../contract-schemas";
import { beLines, CUP, orderOf } from "./delivery-fixtures";
import { orderId } from "./fixtures";

const batch = (seq: number, windowStart: string, windowEnd: string) => ({
  seq,
  windowStart,
  windowEnd,
  value: 30_000_000,
  lines: [{ orderLineId: CUP, sku: "CUP", cartons: 30, units: 30_000 }],
});
const contractOf = (batches: unknown[]) =>
  contractDtoSchema.parse({
    id: "c0a70000-0000-4000-8000-000000000001",
    contractNumber: "HD-1",
    orderId,
    orderNumber: "SO-1",
    status: "EFFECTIVE",
    totals: { netAmount: 100, taxAmount: 8, totalAmount: 108, currency: "VND" },
    deliverySchedule: batches,
    version: 1,
  });
const scheduleOf = (batches: unknown[]) => deliveryScheduleDtoSchema.parse({ orderId, batches });

const twoBatches = contractOf([
  batch(1, "2027-01-14", "2027-01-16"),
  batch(2, "2027-01-28", "2027-01-30"),
]);

const waiting = {
  status: "CONFIRMED",
  statusGroup: "CONFIRMED",
  deliveryState: "NOT_SHIPPED",
  shipments: [],
  deliveryFailures: [],
  timeline: [],
  lines: beLines,
};

function renderSheet(
  order: ReturnType<typeof orderOf>,
  {
    contract = twoBatches,
    schedule,
  }: {
    contract?: ReturnType<typeof contractOf> | null;
    schedule?: ReturnType<typeof scheduleOf>;
  } = {},
) {
  renderWithProviders(
    <OrderShippingSheet
      order={order}
      contract={contract}
      schedule={schedule}
      installments={undefined}
      cards={undefined}
    />,
  );
}

const rowsOf = (title: string) =>
  within(screen.getByRole("list", { name: title }))
    .getAllByRole("listitem")
    .filter((row) => /^Đợt \d/.test(row.textContent ?? ""));

beforeEach(() => {
  signIn();
  vi.spyOn(api, "get").mockImplementation(async (url: string) => {
    if (url.endsWith("/vehicles")) return { data: [] };
    throw new ApiError(404, "NOT_FOUND", url);
  });
});
afterEach(() => {
  vi.restoreAllMocks();
  signOut();
});

describe("the delivery sheet of an order whose goods are still to leave", () => {
  it("opens on the next batch, its days in force and what is in it, then lists them all", () => {
    renderSheet(orderOf(waiting), {
      schedule: scheduleOf([
        {
          seq: 1,
          state: "AWAITING_STOCK",
          contractWindowStart: "2027-01-14",
          contractWindowEnd: "2027-01-16",
          windowStart: "2027-01-18",
          windowEnd: "2027-01-20",
          windowChanges: [
            { id: "w-1", reason: "CUSTOMER_REQUEST", changedAt: "2027-01-10T03:00:00Z" },
          ],
        },
      ]),
    });
    const next = screen.getByRole("heading", { name: "Đợt 1 dự kiến giao" }).parentElement!;
    expect(next).toHaveTextContent("18/01 – 20/01/2027");
    expect(next).toHaveTextContent("1 mặt hàng · 30 thùng");
    expect(rowsOf("Lịch giao")).toHaveLength(2);
  });

  it("does not number the one batch there is", () => {
    renderSheet(orderOf(waiting), {
      contract: contractOf([batch(1, "2027-01-14", "2027-01-16")]),
    });
    expect(screen.getByRole("heading", { name: "Đơn này dự kiến giao" })).toBeInTheDocument();
    // Its days and goods are all there is to say: no list of one under it.
    expect(screen.queryByRole("list", { name: "Lịch giao" })).not.toBeInTheDocument();
  });

  it("still lists the one batch there is once it moved: from when and why stand there", () => {
    renderSheet(orderOf(waiting), {
      contract: contractOf([batch(1, "2027-01-14", "2027-01-16")]),
      schedule: scheduleOf([
        {
          seq: 1,
          state: "AWAITING_STOCK",
          contractWindowStart: "2027-01-14",
          contractWindowEnd: "2027-01-16",
          windowStart: "2027-01-18",
          windowEnd: "2027-01-20",
          windowChanges: [{ id: "w-1", reason: "SELLER_DELAY", changedAt: "2027-01-10T03:00:00Z" }],
        },
      ]),
    });
    expect(rowsOf("Lịch giao")[0]).toHaveTextContent(
      "Đã dời từ 14/01 – 16/01/2027 vì chúng tôi giao trễ so với lịch",
    );
  });

  it("lists only what is left once a batch has gone: the ones gone are the deliveries above", () => {
    renderSheet(
      orderOf({
        ...waiting,
        status: "SHIPPED",
        statusGroup: "SHIPPING",
        deliveryState: "PARTIALLY_DELIVERED",
        shipments: [{ shipmentCode: "SH-1", status: "DELIVERED" }],
      }),
      { schedule: scheduleOf([{ seq: 1, state: "DELIVERED" }]) },
    );
    expect(screen.getByRole("list", { name: /Các lần giao/ })).toBeInTheDocument();
    expect(screen.queryByText(/dự kiến giao/)).not.toBeInTheDocument();
    const [left, ...rest] = rowsOf("Các đợt còn lại");
    expect(rest).toEqual([]);
    expect(left).toHaveTextContent(/^Đợt 2/);
  });

  it("promises no batch of an order that was cancelled", () => {
    renderSheet(orderOf({ ...waiting, status: "CANCELLED", statusGroup: "CANCELLED" }));
    expect(screen.getByText("Đơn đã hủy nên không giao hàng.")).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Lịch giao" })).not.toBeInTheDocument();
  });

  it("lists none once everything has come, whatever the contract still names", () => {
    renderSheet(
      orderOf({
        ...waiting,
        status: "DELIVERED",
        statusGroup: "DELIVERED",
        deliveryState: "DELIVERED",
        shipments: [{ shipmentCode: "SH-1", status: "DELIVERED" }],
      }),
    );
    expect(screen.queryByRole("list", { name: /Lịch giao|còn lại/ })).not.toBeInTheDocument();
  });
});

describe("batchesToCome", () => {
  const batches = [{ seq: 1 }, { seq: 2 }, { seq: 3 }];
  const seqs = (views?: { seq: number; state?: string }[]) =>
    batchesToCome(batches, views && scheduleOf(views).batches).map(({ seq }) => seq);

  it("leaves out what is on the road, delivered or closed", () => {
    expect(
      seqs([
        { seq: 1, state: "DELIVERED" },
        { seq: 2, state: "IN_DELIVERY" },
      ]),
    ).toEqual([3]);
    expect(
      seqs([
        { seq: 1, state: "CLOSED" },
        { seq: 2, state: "READY" },
      ]),
    ).toEqual([2, 3]);
  });

  it("counts a batch nobody has told of as still to come", () => {
    expect(seqs()).toEqual([1, 2, 3]);
    expect(seqs([{ seq: 1 }])).toEqual([1, 2, 3]);
  });
});
