import { describe, expect, it } from "vitest";

import { placeSaid, stepOf } from "@/lib/domain/order-way";
import { RAW_SHORTFALL } from "@/test/shortfall-card-fixture";

import { chatDealSchema } from "../deal-schemas";
import { docketOf } from "../docket-model";
import { chatMessageDtoSchema } from "../schemas";

import { cardMessageJson } from "./fixtures";

import type { Ask } from "../asks";
import type { ChatMessage } from "../types";

const deal = (fields: Record<string, unknown>) =>
  chatDealSchema.parse({
    key: "q-1",
    label: "QT-1",
    quote: { id: "q-1", number: "QT-1", status: "SENT" },
    ...fields,
  });

const facts = (docket: ReturnType<typeof docketOf>) =>
  Object.fromEntries(docket.rows.map(({ id, fact }) => [id, fact]));

/** The paper of the docket that is being settled. */
const openRow = (docket: ReturnType<typeof docketOf>) =>
  docket.rows.find(({ state }) => state === "now")?.id ?? null;

/** How far the docket says it has come; null where it draws no line. */
const placeIn = ({ place }: ReturnType<typeof docketOf>) => place && placeSaid(place);

const ask = (fields: Partial<Ask>): Ask => ({
  messageId: "m",
  seq: 1,
  deal: "q-1",
  kind: "QUOTE",
  label: "Trả lời báo giá",
  state: "Chờ trả lời báo giá bổ sung",
  due: null,
  overdue: false,
  amount: null,
  ...fields,
});

describe("the docket of a deal", () => {
  it("of a quote alone stands at the first step and leads to the quote", () => {
    const docket = docketOf(deal({}));
    expect(docket).toMatchObject({
      state: "Chờ Quý khách trả lời",
      number: "QT-1",
      href: "/account/quotes/q-1",
    });
    // Its own row does not say again what stands above it.
    expect(docket.rows[0]).toMatchObject({ id: "quote", state: "now", fact: null });
    expect(docket.rows.slice(1).every(({ href, fact }) => href === null && fact === null)).toBe(
      true,
    );
  });

  it("of an order names one fact for each paper, and leads each to its place on the order's page", () => {
    const docket = docketOf(
      deal({
        quote: { id: "q-1", number: "QT-1", status: "CONVERTED" },
        order: { id: "o-1", number: "SO-1", status: "SHIPPED", total: 1000, currency: "VND" },
        contract: { id: "c-1", number: "HD-1", status: "SIGNED" },
        installments: { paid: 1, total: 2, outstanding: 14_310_000 },
        shipping: {
          deliveryBatches: 0,
          shipments: [{ id: "s-1", code: "S1", status: "HANDED_OVER" }],
        },
      }),
    );
    expect(docket).toMatchObject({ number: "SO-1", href: "/account/orders/o-1" });
    expect(facts(docket)).toMatchObject({
      quote: "Đã tạo đơn",
      contract: "Đã ký",
      payments: expect.stringMatching(/^1\/2 đợt, còn 14\.310\.000.*, chưa đến hạn$/),
      production: "Đã in xong",
      shipping: "Đang giao",
      invoices: null,
    });
    expect(docket.rows.find(({ id }) => id === "contract")?.href).toBe(
      "/account/orders/o-1?tab=contract",
    );
  });

  it("is headed by what it asks of the customer, and its rows do not say the same again", () => {
    const order = { id: "o-1", number: "SO-1", status: "PENDING_CONTRACT" };
    const contract = { id: "c-1", number: "HD-1", status: "SENT" };
    const docket = docketOf(deal({ order, contract }), [], [ask({})]);
    expect(docket.state).toBe("Chờ trả lời báo giá bổ sung");
    expect(facts(docket)).toMatchObject({ contract: "Ký sau khi trả lời báo giá" });
  });

  it("counts several invoices, and numbers a single one", () => {
    const invoice = { id: "i-1", symbol: "1C26TAA", invoiceNumber: 101 };
    const order = { id: "o-1", number: "SO-1", status: "DELIVERED" };
    expect(facts(docketOf(deal({ order, invoices: [invoice] }))).invoices).toBe("Số 0000101");
    expect(
      facts(docketOf(deal({ order, invoices: [invoice, { ...invoice, id: "i-2" }] }))).invoices,
    ).toBe("2 hóa đơn");
  });
});

describe("how far a deal has come", () => {
  const orderAt = (status: string, fields: Record<string, unknown> = {}) =>
    deal({ order: { id: "o-1", number: "SO-1", status }, ...fields });
  const quoteAt = (status: string) => deal({ quote: { id: "q-1", number: "QT-1", status } });

  it("tells goods being packed from goods on the road, each by the words of its page", () => {
    const packed = docketOf(orderAt("PACKED"));
    expect([packed.state, placeIn(packed)]).toEqual([
      "Đang chuẩn bị hàng",
      "Bước 7 trên 9: Chuẩn bị hàng",
    ]);
    const shipped = docketOf(orderAt("SHIPPED"));
    expect([shipped.state, placeIn(shipped)]).toEqual([
      "Đang giao hàng",
      "Bước 8 trên 9: Giao hàng",
    ]);
  });

  it("is told by the quote until the customer has an order to see", () => {
    expect(placeIn(docketOf(quoteAt("SENT")))).toBe("Bước 1 trên 9: Báo giá");
    const accepted = docketOf(quoteAt("ACCEPTED"));
    // Answered: what is under way is ours to do, the contract.
    expect(placeIn(accepted)).toBe("Đang ở bước lập hợp đồng");
    expect(openRow(accepted)).toBe("contract");
    expect(facts(accepted).contract).toBe("Chúng tôi đang lập");
  });

  // A line drawn full said "Xong cả 6 bước" of what was called off.
  it("shows no way for what was called off", () => {
    for (const status of ["EXPIRED", "CANCELLED"]) {
      expect(docketOf(quoteAt(status)).place).toBeNull();
    }
    const cancelled = docketOf(orderAt("CANCELLED"));
    expect([cancelled.state, cancelled.place]).toEqual(["Đã hủy", null]);
  });

  it("does not guess where an order on hold was, unless its goods had left", () => {
    expect(docketOf(orderAt("ON_HOLD")).place).toBeNull();
    const shipments = [{ id: "s-1", code: "S1", status: "DELIVERY_FAILED" }];
    const back = docketOf(orderAt("ON_HOLD", { shipping: { deliveryBatches: 0, shipments } }));
    expect([back.state, placeIn(back), openRow(back)]).toEqual([
      "Chưa giao được",
      "Đang ở bước giao hàng",
      "shipping",
    ]);
  });

  it("numbers a paper that waits for the customer only while the deal is at the stage of that paper", () => {
    const place = (status: string, kind: Ask["kind"]) =>
      docketOf(orderAt(status), [], [ask({ kind })]).place!;
    expect(stepOf(place("PENDING_CONTRACT", "CONTRACT"))).toBe("Bước 3/9");
    expect(stepOf(place("PENDING_PAYMENT", "TRANSFER"))).toBe("Bước 4/9");
    // A second installment falls due while the goods are on the road: the line stays, "8/9" is no step of a transfer.
    expect(stepOf(place("SHIPPED", "TRANSFER"))).toBeNull();
    expect(placeSaid(place("SHIPPED", "TRANSFER"))).toBe("Đang ở bước giao hàng");
  });

  it("calls an order that is over by the words of its page, not one under way", () => {
    const invoices = [{ id: "i-1", symbol: "1C26TAA", invoiceNumber: 101 }];
    const over = (status: string, own?: string) =>
      docketOf(orderAt(status, { invoices }), [], [], own);
    for (const docket of [over("CLOSED"), over("REFUNDED"), over("CLOSED", "RETURNED")]) {
      expect(placeIn(docket)).toBe("Xong cả 9 bước");
      expect(openRow(docket)).toBeNull();
    }
    expect(over("CLOSED").state).toBe("Đã đóng");
    expect(over("REFUNDED").state).toBe("Đã trả hàng");
    // Only the order itself knows that part of the goods was kept.
    expect(over("RETURNED", "PARTIALLY_RETURNED").state).toBe("Giữ một phần hàng");
  });

  it("says of an invoice still to come what the order's page says of it", () => {
    // "Đang ở bước này" would put the order at its invoices, beside a line that has it at the goods received.
    const docket = docketOf(orderAt("DELIVERED"));
    expect(placeIn(docket)).toBe("Bước 9 trên 9: Nhận hàng");
    expect(facts(docket).invoices).toBe("Đang phát hành");
    // Nobody has looked for the invoices of a deal the talk alone tells of.
    const { quote: _quote, ...alone } = orderAt("DELIVERED");
    expect(facts(docketOf(alone)).invoices).toBeNull();
  });

  it("does not say of production that it is under way before it has begun", () => {
    expect(facts(docketOf(orderAt("CONFIRMED"))).production).toBe("Sắp bắt đầu");
    expect(facts(docketOf(orderAt("ON_HOLD"))).production).toBe("Đơn đang được xem xét");
  });
});

describe("where an order stands while a delivery is not settled", () => {
  const order = { id: "o-1", number: "SO-1", status: "SHIPPED" };
  const trip = (status: string, code: string, handedOverAt = "2026-12-01T01:00:00Z") => ({
    id: code,
    code,
    status,
    handedOverAt,
  });
  const paper = (kind: string, payload: Record<string, unknown>, state = "OPEN") =>
    chatMessageDtoSchema.parse(
      cardMessageJson(kind, { orderId: "o-1", ...payload }, { state }, { id: kind, seq: 1 }),
    ) as ChatMessage;
  const stateOf = (...timeline: ChatMessage[]) => docketOf(deal({ order }), timeline).state;

  it("is on its way while nothing is wrong", () => {
    expect(stateOf()).toBe("Đang giao hàng");
  });

  it("says that nobody took the goods, then what was agreed about them", () => {
    const failure = (status: string) => paper("DELIVERY_FAILURE", { caseId: "f-1", status });
    expect(stateOf(failure("OPEN"))).toBe("Chưa giao được");
    expect(stateOf(failure("REDELIVERY"))).toBe("Chờ giao lại");
    expect(stateOf(failure("AWAITING_CUSTOMER"))).toBe("Hàng đang giữ ở kho");
    expect(stateOf(failure("REDELIVERED"))).toBe("Đang giao hàng");
  });

  it("is on its way again once the new trip has left, though its case is not closed yet", () => {
    const shipments = [trip("RETURNED", "S1"), trip("HANDED_OVER", "S2", "2026-12-05T01:00:00Z")];
    const docket = docketOf(deal({ order, shipping: { deliveryBatches: 0, shipments } }), [
      paper("DELIVERY_FAILURE", { caseId: "f-1", status: "REDELIVERY" }),
    ]);
    expect([docket.state, placeIn(docket)]).toEqual(["Đang giao hàng", "Bước 8 trên 9: Giao hàng"]);
  });

  it("keeps the line at the delivery without its number, and no row says that it is on its way", () => {
    const shipments = [trip("DELIVERY_FAILED", "S1")];
    const docket = docketOf(deal({ order, shipping: { deliveryBatches: 0, shipments } }));
    expect(placeIn(docket)).toBe("Đang ở bước giao hàng");
    expect(stepOf(docket.place!)).toBeNull();
    // The headline has said it.
    expect(facts(docket).shipping).toBeNull();
  });

  it("says what is missing until the way is agreed; goods nobody took come first", () => {
    const missing = paper("DELIVERY_SHORTFALL", { ...RAW_SHORTFALL, orderId: "o-1" });
    expect(stateOf(missing)).toBe("Giao thiếu 3 thùng");
    expect(stateOf(missing, paper("DELIVERY_FAILURE", { caseId: "f-1", status: "OPEN" }))).toBe(
      "Chưa giao được",
    );
  });

  it("reads the last trip where the talk holds no paper about it, and nothing of another order", () => {
    const shipments = [
      trip("DELIVERED", "S1"),
      trip("DELIVERY_FAILED", "S2", "2026-12-05T01:00:00Z"),
    ];
    expect(docketOf(deal({ order, shipping: { deliveryBatches: 0, shipments } })).state).toBe(
      "Chưa giao được",
    );
    expect(
      stateOf(paper("DELIVERY_FAILURE", { caseId: "f-9", orderId: "o-9", status: "OPEN" })),
    ).toBe("Đang giao hàng");
  });

  it("counts the trips that got there, and says so while none has left", () => {
    const shippingOf = (status: string, shipments: unknown[], deliveryBatches = 0) =>
      facts(
        docketOf(deal({ order: { ...order, status }, shipping: { deliveryBatches, shipments } })),
      ).shipping;
    expect(shippingOf("SHIPPED", [trip("DELIVERED", "S1"), trip("HANDED_OVER", "S2")])).toBe(
      "1/2 chuyến đã giao",
    );
    expect(shippingOf("SHIPPED", [trip("DELIVERED", "S1")], 3)).toBe("1/3 đợt đã giao");
    expect(shippingOf("DELIVERED", [])).toBe("Đã giao");
    expect(shippingOf("PACKED", [])).toBe("Chưa giao");
    // Goods that came back did not get there.
    expect(shippingOf("RETURNED", [trip("RETURNED", "S1")])).toBeNull();
  });
});
