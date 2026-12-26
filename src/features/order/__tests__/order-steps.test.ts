import { describe, expect, it } from "vitest";

import { customerEInvoiceDtoSchema } from "@/lib/einvoices/schemas";
import { beInvoice } from "@/lib/einvoices/__tests__/fixtures";
import { placeSaid, stepOf } from "@/lib/domain/order-way";
import { beInstallment, beOrderInstallments } from "@/lib/installments/__tests__/fixtures";
import { orderInstallmentsDtoSchema } from "@/lib/installments/schemas";

import { contractDtoSchema } from "../contract-schemas";
import { cardPlace, openingSheet, orderSheets, type OrderPapers } from "../order-steps";
import { orderCardDtoSchema, orderDtoSchema } from "../schemas";
import { beCard, beOrder, orderId } from "./fixtures";

/** BE status and the group the customer reads it by. */
const STATES = {
  toSign: { status: "PENDING_CONTRACT", statusGroup: "AWAITING_CONTRACT" },
  toPay: { status: "PENDING_PAYMENT", statusGroup: "AWAITING_PAYMENT" },
  confirmed: { status: "CONFIRMED", statusGroup: "CONFIRMED" },
  made: { status: "AWAITING_STOCK", statusGroup: "AWAITING_STOCK" },
  printing: { status: "IN_PRODUCTION", statusGroup: "IN_PRODUCTION" },
  held: { status: "ON_HOLD", statusGroup: "UNDER_REVIEW" },
  heldOnTheRoad: {
    status: "ON_HOLD",
    statusGroup: "UNDER_REVIEW",
    deliveryState: "DELIVERY_FAILED",
  },
  packing: { status: "PACKED", statusGroup: "PREPARING" },
  shipped: { status: "SHIPPED", statusGroup: "SHIPPING", deliveryState: "IN_TRANSIT" },
  delivered: { status: "DELIVERED", statusGroup: "DELIVERED", deliveryState: "DELIVERED" },
  completed: { status: "COMPLETED", statusGroup: "DELIVERED", deliveryState: "DELIVERED" },
  cancelled: { status: "CANCELLED", statusGroup: "CANCELLED" },
} as const;

/** One printed line of 1.000 pieces and one of stock goods, `good` of the printed ones made. */
const linesWith = (good: number) => [
  { ...beOrder.lines[0], production: { state: "NOT_REQUIRED", goodQuantity: 0 } },
  {
    ...beOrder.lines[1],
    quantity: 1_000,
    production: { state: "IN_PROGRESS", goodQuantity: good },
  },
];

const order = (over: Record<string, unknown> = {}) =>
  orderDtoSchema.parse({ ...beOrder, lines: linesWith(0), ...over });

const contract = (over: Record<string, unknown> = {}) =>
  contractDtoSchema.parse({
    id: "c0a70000-0000-4000-8000-000000000001",
    contractNumber: "HD-20260910-900001-1",
    orderId,
    orderNumber: beOrder.orderNumber,
    status: "SENT",
    totals: { netAmount: 100, taxAmount: 8, totalAmount: 108 },
    version: 1,
    ...over,
  });

/** A plan with one installment per status, in their order. */
const plan = (...statuses: string[]) =>
  orderInstallmentsDtoSchema.parse(
    beOrderInstallments({
      installments: statuses.map((status, index) => beInstallment({ seq: index + 1, status })),
    }),
  );

const invoice = (over: Record<string, unknown> = {}) =>
  customerEInvoiceDtoSchema.parse(beInvoice(over));

const facts = (of: ReturnType<typeof order>, papers: OrderPapers = {}) =>
  Object.fromEntries(orderSheets(of, papers).map(({ id, fact }) => [id, fact]));
const opens = (of: ReturnType<typeof order>) => openingSheet(of);

describe("the one thing each sheet says", () => {
  it("names the quote the order came of, or that it came of none", () => {
    expect(facts(order({ sourceQuoteNumber: "QT-20260905-9001" })).quote).toBe("QT-20260905-9001");
    expect(facts(order()).quote).toBe("Không qua báo giá");
  });

  it("tells who the contract waits for, then the day it was signed", () => {
    const toSign = order(STATES.toSign);
    expect(facts(toSign, { contract: null }).contract).toBe("Chưa có hợp đồng");
    expect(facts(toSign, { contract: contract() }).contract).toBe("Chờ Quý khách ký");
    expect(facts(toSign, { contract: contract({ status: "CUSTOMER_SIGNED" }) }).contract).toBe(
      "Đã ký, chờ công ty ký",
    );
    expect(
      facts(order(STATES.printing), {
        contract: contract({ status: "SIGNED", signedOn: "2026-09-12" }),
      }).contract,
    ).toBe("Đã ký ngày 12/09/2026");
  });

  // `undefined`: nobody has read it yet, or it could not be read.
  it.each(["toSign", "printing", "cancelled"] as const)(
    "does not say there is no contract while it has not been read: %s",
    (state) => {
      expect(facts(order(STATES[state]), { contract: undefined }).contract).not.toBe(
        "Chưa có hợp đồng",
      );
    },
  );

  it("counts the installments paid, leaving out those called off", () => {
    expect(
      facts(order(), { installments: plan("PAID", "DUE", "NOT_DUE", "CANCELLED") }).payments,
    ).toBe("Đã trả 1/3 đợt");
    // None before the contract is signed: the contract says how it will be paid.
    expect(facts(order(STATES.toSign)).payments).toBe("Theo hợp đồng");
  });

  it("counts the good pieces while only some are made: stock goods are not printed", () => {
    expect(facts(order({ ...STATES.printing, lines: linesWith(400) })).production).toBe(
      "400/1.000 cái đạt",
    );
    // More were printed than ordered: the customer gets what was ordered.
    expect(facts(order({ ...STATES.packing, lines: linesWith(1_050) })).production).toBe(
      "Đã xong 1.000 cái",
    );
  });

  // The BE counts nothing before the goods are in the warehouse: the order's own state tells how far they are.
  it("says what the printing waits for, that it is under way, or that it is over", () => {
    expect(facts(order(STATES.toSign)).production).toBe("Sau khi ký hợp đồng");
    expect(facts(order(STATES.toPay)).production).toBe("Sau khi thanh toán");
    expect(facts(order(STATES.confirmed)).production).toBe("Sắp bắt đầu");
    expect(facts(order(STATES.made)).production).toBe("Đang thực hiện");
    expect(facts(order(STATES.printing)).production).toBe("Đang thực hiện");
    expect(facts(order(STATES.held)).production).toBe("Đơn đang được xem xét");
    expect(facts(order(STATES.shipped)).production).toBe("Đã xong 1.000 cái");
    // Held because nobody took the goods: they were made all the same.
    expect(facts(order(STATES.heldOnTheRoad))).toMatchObject({
      production: "Đã xong 1.000 cái",
      shipping: "Chưa giao được",
    });
  });

  // The BE gives a line no design was made for the state NOT_REQUIRED, whatever becomes of the order.
  it("does not speak of printing where nothing is printed", () => {
    const stock = { lines: [{ ...beOrder.lines[0], production: linesWith(0)[0]?.production }] };
    for (const state of [STATES.toSign, STATES.confirmed, STATES.shipped]) {
      expect(facts(order({ ...state, ...stock })).production).toBe("Không phải in");
    }
  });

  // The same state comes with a line ordered by the SKU of an approved design: the design says that it is printed.
  it("tells how far the printing is of a line made to a design, whatever its state says", () => {
    const bySku = {
      lines: [
        {
          ...beOrder.lines[0],
          quantity: 1_000,
          designName: "Ly nhựa Noel",
          production: { state: "NOT_REQUIRED", goodQuantity: 0 },
        },
      ],
    };
    expect(facts(order({ ...STATES.toSign, ...bySku })).production).toBe("Sau khi ký hợp đồng");
    expect(facts(order({ ...STATES.made, ...bySku })).production).toBe("Đang thực hiện");
    expect(facts(order({ ...STATES.shipped, ...bySku })).production).toBe("Đã xong 1.000 cái");
  });

  it("says where the goods are once there are goods to bring", () => {
    expect(facts(order(STATES.printing)).shipping).toBe("Sau khi in xong");
    expect(facts(order(STATES.packing)).shipping).toBe("Chưa giao");
    expect(facts(order(STATES.shipped)).shipping).toBe("Đang trên đường giao");
    expect(facts(order(STATES.delivered)).shipping).toBe("Đã giao");
    // A delivery that is not settled says more than the order's own state.
    expect(facts(order(STATES.shipped), { open: { state: "Giao thiếu 3 thùng" } }).shipping).toBe(
      "Giao thiếu 3 thùng",
    );
  });

  it("names the invoice, counts several, and says when the first will come", () => {
    const delivered = order(STATES.delivered);
    expect(facts(order(STATES.shipped), { invoices: [] }).invoices).toBe("Sau mỗi đợt giao");
    // The goods have come: it is no longer a matter of when they do.
    expect(facts(delivered, { invoices: [] }).invoices).toBe("Đang phát hành");
    expect(facts(delivered, { invoices: [invoice()] }).invoices).toBe("Số 1C26TAA-0000042");
    expect(
      facts(delivered, {
        invoices: [invoice(), invoice({ id: "5e1a0000-0000-4000-8000-000000000002" })],
      }).invoices,
    ).toBe("2 hóa đơn");
    expect(
      facts(delivered, {
        invoices: [
          invoice(),
          invoice({ id: "5e1a0000-0000-4000-8000-000000000002", status: "REPLACED" }),
        ],
      }).invoices,
    ).toBe("1 hóa đơn, 1 đã thay");
  });

  // "Sau khi in xong" would promise goods that are not coming.
  it("promises nothing more once the order was cancelled, and keeps what was done before", () => {
    const cancelled = order(STATES.cancelled);
    expect(facts(cancelled, { contract: null, installments: undefined, invoices: [] })).toEqual({
      quote: "Không qua báo giá",
      contract: "Không có hợp đồng",
      payments: "Đã dừng",
      production: "Không sản xuất",
      shipping: "Không giao",
      invoices: "Không có hóa đơn",
    });
    expect(
      facts(cancelled, {
        contract: contract({ status: "CANCELLED" }),
        installments: plan("PAID", "CANCELLED"),
        invoices: [invoice()],
      }),
    ).toMatchObject({
      contract: "Đã hủy",
      payments: "Đã trả 1/1 đợt",
      invoices: "Số 1C26TAA-0000042",
    });
  });
});

describe("the sheet an order opens on", () => {
  it.each([
    ["toSign", "contract"],
    ["toPay", "payments"],
    ["confirmed", "production"],
    ["made", "production"],
    ["printing", "production"],
    ["held", "production"],
    ["heldOnTheRoad", "shipping"],
    ["packing", "shipping"],
    ["shipped", "shipping"],
    ["delivered", "shipping"],
    ["completed", "shipping"],
    ["cancelled", "payments"],
  ] as const)("%s: %s, where it stands", (state, sheet) => {
    expect(opens(order(STATES[state]))).toBe(sheet);
  });
});

describe("how far an order of the list has come", () => {
  const placeOf = (over: Record<string, unknown>, open = false) =>
    cardPlace(orderCardDtoSchema.parse({ ...beCard, ...over }), open);
  const said = (...of: Parameters<typeof placeOf>) => {
    const place = placeOf(...of);
    return place && placeSaid(place);
  };

  it("tells goods being packed from goods on the road", () => {
    expect(said(STATES.packing)).toBe("Bước 7 trên 9: Chuẩn bị hàng");
    expect(said(STATES.shipped)).toBe("Bước 8 trên 9: Giao hàng");
  });

  // Its row still reads "Chờ thanh toán": a number of the production beside it would contradict it.
  it("goes by the state the row reads, not by what was paid", () => {
    expect(said({ ...STATES.toPay, installmentsPaid: 2, installmentsTotal: 2 })).toBe(
      "Bước 4 trên 9: Thanh toán",
    );
  });

  it("tells a completed order from one just delivered, which the BE groups together", () => {
    expect(said(STATES.delivered)).toBe("Bước 9 trên 9: Nhận hàng");
    expect(said(STATES.completed)).toBe("Xong cả 9 bước");
  });

  it("gives no number to an order whose delivery is not settled, and no way to one called off", () => {
    expect(said(STATES.shipped, true)).toBe("Đang ở bước giao hàng");
    expect(stepOf(placeOf(STATES.shipped, true)!)).toBeNull();
    expect(placeOf(STATES.cancelled)).toBeNull();
  });

  it("does not guess how far one on hold had come, unless its goods had left", () => {
    expect(placeOf(STATES.held)).toBeNull();
    expect(said(STATES.heldOnTheRoad)).toBe("Đang ở bước giao hàng");
  });
});
