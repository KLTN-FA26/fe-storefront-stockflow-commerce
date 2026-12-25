import { describe, expect, it } from "vitest";

import { RAW_SHORTFALL } from "@/test/shortfall-card-fixture";

import { chatDealSchema } from "../deal-schemas";
import { docketOf } from "../docket-model";
import { chatMessageDtoSchema } from "../schemas";

import { cardMessageJson } from "./fixtures";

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
    const ask = {
      messageId: "m",
      seq: 1,
      deal: "q-1",
      kind: "QUOTE" as const,
      label: "Trả lời báo giá",
      state: "Chờ trả lời báo giá bổ sung",
      due: null,
      overdue: false,
      amount: null,
    };
    const contract = { id: "c-1", number: "HD-1", status: "SENT" };
    const docket = docketOf(deal({ order, contract }), [], [ask]);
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

  it("counts the trips that got there, and says nothing of trips while the goods are prepared", () => {
    const shippingOf = (status: string, shipments: unknown[], deliveryBatches = 0) =>
      facts(
        docketOf(deal({ order: { ...order, status }, shipping: { deliveryBatches, shipments } })),
      ).shipping;
    expect(shippingOf("SHIPPED", [trip("DELIVERED", "S1"), trip("HANDED_OVER", "S2")])).toBe(
      "1/2 chuyến đã giao",
    );
    expect(shippingOf("SHIPPED", [trip("DELIVERED", "S1")], 3)).toBe("1/3 đợt đã giao");
    expect(shippingOf("DELIVERED", [])).toBe("Đã giao");
    expect(shippingOf("PACKED", [])).toBeNull();
  });
});
