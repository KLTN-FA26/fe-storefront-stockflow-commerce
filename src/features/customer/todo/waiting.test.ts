import { describe, expect, it } from "vitest";

import { beInstallment } from "@/lib/installments/__tests__/fixtures";
import { installmentDtoSchema } from "@/lib/installments/schemas";
import { printSampleListDtoSchema } from "@/lib/print-samples/schemas";

import {
  byKind,
  contractsWaiting,
  deliveriesWaiting,
  designsWaiting,
  inOrder,
  paymentsWaiting,
  quotesWaiting,
  returnsWaiting,
  samplesWaiting,
  whenText,
  type WaitingItem,
} from "./waiting";

const ORDER = "18a05a36-cbcf-93d9-afb5-7b69d242383d";
const OTHER = "01a2043f-3d65-706a-9d7b-dcc7bff017d6";

const owed = (over: Record<string, unknown> = {}) =>
  installmentDtoSchema.parse(
    beInstallment({
      orderId: ORDER,
      amount: 152_100,
      paidAmount: 0,
      outstanding: 152_100,
      status: "DUE",
      paidAt: undefined,
      ...over,
    }),
  );

describe("what each kind of work asks for, and where it is done", () => {
  it("answers a quote on the quote, by the day it ends", () => {
    const { total, items } = quotesWaiting({
      items: [
        {
          id: OTHER,
          quoteNumber: "QT-1",
          firstItemName: "Ly giấy 12oz",
          validUntil: "2026-12-28T02:00:00Z",
          total: 62_640_000,
          currency: null,
        },
      ],
      totalElements: 7,
    });
    // How many wait in all, not how many were read.
    expect(total).toBe(7);
    expect(items[0]).toMatchObject({
      title: "Trả lời báo giá",
      goods: "Ly giấy 12oz",
      by: "2026-12-28T02:00:00Z",
      amount: { value: 62_640_000, currency: "VND" },
      href: `/account/quotes/${OTHER}`,
    });
  });

  it("names an addition to a quote by what it is", () => {
    const { items } = quotesWaiting({
      items: [{ id: OTHER, quoteNumber: "QT-1", kind: "SUPPLEMENT" }],
      totalElements: 1,
    });
    expect(items[0]?.title).toBe("Trả lời báo giá bổ sung");
  });

  it("signs a contract on the contract sheet of its order", () => {
    const { items } = contractsWaiting({
      items: [{ orderId: ORDER, orderNumber: "SO-1", placedAt: "2026-12-20T03:00:00Z" }],
      totalElements: 1,
    });
    expect(items[0]).toMatchObject({
      title: "Ký hợp đồng",
      since: "2026-12-20T03:00:00Z",
      amount: null,
      href: `/account/orders/${ORDER}?tab=contract`,
    });
  });

  it("signs a contract by the day it says, and not before what comes first is settled", () => {
    const order = (orderId: string) => ({ orderId, orderNumber: "SO-1", placedAt: null });
    const { total, items } = contractsWaiting(
      {
        items: [order("ready"), order("supplement"), order("merge"), order("unread")],
        totalElements: 9,
      },
      (orderId) =>
        ({
          ready: { signBy: "2026-12-30", canSign: true, openSupplement: undefined },
          supplement: { canSign: true, openSupplement: { quoteId: OTHER } },
          merge: { canSign: true, mergeAskPending: true, openSupplement: null },
        })[orderId],
    );
    expect(items.map(({ orderId, by }) => [orderId, by])).toEqual([
      ["ready", "2026-12-30"],
      ["unread", undefined],
    ]);
    expect(total).toBe(7);
  });

  it("answers about a delivery on the delivery sheet, for the orders whose goods wait for a word", () => {
    const { total, items } = deliveriesWaiting(
      {
        items: [
          { orderId: ORDER, orderNumber: "SO-1", firstItemName: "Ly giấy 16oz" },
          { orderId: OTHER, orderNumber: "SO-2" },
        ],
        // On the road in all: only what was read can say that it waits.
        totalElements: 30,
      },
      (orderId) => (orderId === ORDER ? { failed: true, missing: 3, by: "2026-12-28" } : null),
    );
    expect(total).toBe(1);
    expect(items).toEqual([
      expect.objectContaining({
        title: "Trả lời về lần giao",
        goods: "Ly giấy 16oz",
        by: "2026-12-28",
        href: `/account/orders/${ORDER}?tab=shipping`,
      }),
    ]);
  });

  it("pays what is still owed of an installment, on the payments sheet of its order", () => {
    const { total, items } = paymentsWaiting([
      owed({ seq: 2, status: "PARTIALLY_PAID", paidAmount: 52_100, outstanding: 100_000 }),
      owed({ seq: 21, name: "Phí giao lại", milestone: "FAILED_TRIP_FEE" }),
    ]);
    expect(total).toBe(2);
    expect(items[0]).toMatchObject({
      title: "Chuyển khoản đợt 2",
      amount: { value: 100_000, currency: "VND" },
      href: `/account/orders/${ORDER}?tab=payments`,
    });
    // A fee is no installment of the contract: it goes by its own name.
    expect(items[1]?.title).toBe("Chuyển khoản phí giao lại");
  });

  it("approves a sample in its round, and only while a round waits for an answer", () => {
    const round = (id: string, openedAt: string) => ({
      id,
      roundNo: 1,
      openedAt,
      status: "WAITING",
      skus: [{ productionOrderLineId: `${id}-l`, name: "Ly giấy 12oz" }],
    });
    const samples = printSampleListDtoSchema.parse([
      {
        productionOrderId: "a",
        status: "X",
        salesOrderNumber: "SO-1",
        waitingRoundId: "a2",
        // The round before it was answered already.
        rounds: [round("a1", "2026-12-10T00:00:00Z"), round("a2", "2026-12-18T00:00:00Z")],
      },
      { productionOrderId: "b", status: "X", waitingRoundId: null, rounds: [round("b1", "")] },
    ]);
    expect(samplesWaiting(samples)).toEqual({
      total: 1,
      items: [
        expect.objectContaining({
          title: "Duyệt mẫu in",
          goods: "Ly giấy 12oz",
          number: "SO-1",
          since: "2026-12-18T00:00:00Z",
          href: "/my-designs/print-samples?round=a2",
        }),
      ],
    });
  });

  it("corrects a design in the design tool, and sends goods back from the return", () => {
    expect(
      designsWaiting({ items: [{ id: OTHER, name: "Ly Tết", reviewedAt: null }], totalElements: 1 })
        .items[0],
    ).toMatchObject({ title: "Sửa thiết kế", goods: "Ly Tết", href: `/design/${OTHER}` });
    const [parcel] = returnsWaiting({
      items: [
        {
          id: OTHER,
          rmaNumber: "RMA-1",
          orderId: ORDER,
          orderNumber: null,
          returnDeadline: "2026-12-31",
        },
      ],
      totalElements: 1,
    }).items;
    expect(parcel).toMatchObject({
      title: "Gửi hàng trả về",
      by: "2026-12-31",
      // The return's own number where its order is not named.
      number: "RMA-1",
      href: `/account/returns/${OTHER}`,
    });
  });
});

const item = (key: string, over: Partial<WaitingItem> = {}): WaitingItem => ({
  kind: "quote",
  key,
  title: key,
  goods: null,
  number: null,
  href: "/",
  ...over,
});

describe("the order the work is shown in", () => {
  const shown = (...items: WaitingItem[]) =>
    inOrder([{ total: items.length, items }]).items.map(({ key }) => key);

  it("puts what is late first, then the nearest day, then what has waited longest", () => {
    expect(
      shown(
        item("waits since the 20th", { since: "2026-12-20T03:00:00Z" }),
        item("no day at all"),
        item("by the 30th", { by: "2026-12-30" }),
        item("waits since the 10th", { since: "2026-12-10T03:00:00Z" }),
        item("late, by the 21st", { by: "2026-12-21", overdue: true }),
        item("by the 26th", { by: "2026-12-26" }),
        item("late, by the 19th", { by: "2026-12-19", overdue: true }),
      ),
    ).toEqual([
      "late, by the 19th",
      "late, by the 21st",
      "by the 26th",
      "by the 30th",
      "waits since the 10th",
      "waits since the 20th",
      "no day at all",
    ]);
  });

  it("mixes the kinds, and counts what each has in all", () => {
    const { total, items } = inOrder([
      { total: 4, items: [item("sign", { since: "2026-12-01T03:00:00Z" })] },
      { total: 1, items: [item("pay", { by: "2026-12-26" })] },
    ]);
    expect(total).toBe(5);
    expect(items.map(({ key }) => key)).toEqual(["pay", "sign"]);
  });
});

describe("one card for each kind of work", () => {
  const vnd = (value: number) => ({ value, currency: "VND" });

  it("joins several of a kind into one card that says how many, and what they come to", () => {
    const cards = byKind([
      item("late", {
        kind: "payment",
        overdue: true,
        by: "2026-10-01",
        amount: vnd(100_000),
        orderId: ORDER,
      }),
      item("sign", { kind: "contract", by: "2026-12-30" }),
      item("next", { kind: "payment", by: "2026-12-31", amount: vnd(50_000), orderId: OTHER }),
    ]);
    expect(cards).toEqual([
      // The goods and the day of the most pressing one; the way in leads to where all of them are.
      expect.objectContaining({
        title: "Chuyển khoản 2 đợt",
        many: 2,
        orderId: ORDER,
        by: "2026-10-01",
        amount: vnd(150_000),
        href: "/account/payments",
      }),
      // One alone keeps its own title and its own way in.
      expect.objectContaining({ key: "sign", title: "sign", href: "/" }),
    ]);
  });

  it("leaves the work of one kind alone as it is", () => {
    const quotes = [item("a"), item("b")];
    expect(byKind(quotes)).toEqual(quotes);
  });

  it("does not add up what is not in one currency", () => {
    const [, card] = byKind([
      item("sign", { kind: "contract" }),
      item("a", { kind: "payment", amount: vnd(100_000) }),
      item("b", { kind: "payment", amount: { value: 20, currency: "USD" } }),
    ]);
    expect(card?.amount).toBeNull();
  });
});

describe("the one word on time", () => {
  // 01:30 on the 25th in Vietnam, still the 24th in UTC.
  const now = new Date("2026-12-24T18:30:00Z");

  it.each([
    ["Quá hạn 3 ngày", { by: "2026-12-22", overdue: true }],
    // The clock of this device may run ahead of the BE's: what is past its day is late, whoever says so.
    ["Quá hạn 1 ngày", { by: "2026-12-24" }],
    ["Đã quá hạn", { by: "2026-12-25", overdue: true }],
    ["Đã quá hạn", { overdue: true }],
    ["Hạn hôm nay", { by: "2026-12-25" }],
    ["Còn 1 ngày", { by: "2026-12-26" }],
    ["Còn 7 ngày", { by: "2027-01-01" }],
    ["Hạn 02/01/2027", { by: "2027-01-02" }],
    ["Từ hôm nay", { since: "2026-12-24T17:00:00Z" }],
    ["Đã chờ 1 ngày", { since: "2026-12-24T16:59:00Z" }],
    ["Đã chờ 15 ngày", { since: "2026-12-10T03:00:00Z" }],
  ])("%s, counted in Vietnamese days", (said, item) => {
    expect(whenText(item, now)).toBe(said);
  });

  it("claims nothing where neither a day nor a beginning is known", () => {
    expect(whenText({}, now)).toBeNull();
  });
});
