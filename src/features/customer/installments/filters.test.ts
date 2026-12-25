import { describe, expect, it } from "vitest";

import { beInstallment } from "@/lib/installments/__tests__/fixtures";
import { installmentDtoSchema } from "@/lib/installments/schemas";

import { dueWords } from "./due-words";
import { PAYMENT_PARTS, closedRows, opensPaid, owingRows, partOf, paymentsTotals } from "./filters";

const row = (over: Record<string, unknown>) => installmentDtoSchema.parse(beInstallment(over));
const id = (n: number) => `6c7d8e9f-0000-4000-8000-00000000000${n}`;

const paid = row({ installmentId: id(1), seq: 1 });
const notDue = row({
  installmentId: id(2),
  seq: 2,
  milestone: "BEFORE_DELIVERY",
  status: "NOT_DUE",
  paidAmount: 0,
  outstanding: 200_000,
  dueDate: undefined,
});
const due = row({
  installmentId: id(3),
  seq: 3,
  milestone: "AFTER_DELIVERY",
  status: "DUE",
  paidAmount: 0,
  outstanding: 300_000,
  dueDate: "2099-12-01",
});
const overdue = row({
  installmentId: id(4),
  seq: 4,
  milestone: "AFTER_DELIVERY",
  status: "PARTIALLY_PAID",
  overdue: true,
  paidAmount: 100_000,
  outstanding: 254_900,
  dueDate: "2026-10-01",
});
const holding = row({
  installmentId: id(5),
  seq: 5,
  milestone: "BEFORE_DELIVERY",
  status: "DUE",
  paidAmount: 0,
  outstanding: 50_000,
  dueDate: undefined,
});
const cancelled = row({ installmentId: id(6), seq: 6, status: "CANCELLED", outstanding: 0 });
const all = [paid, notDue, due, overdue, holding, cancelled];
const seqs = (rows: readonly { seq: number }[]) => rows.map(({ seq }) => seq);

describe("what is still to pay", () => {
  it("comes in two parts: due, late first, then what goods wait for, then by day; and not due yet", () => {
    const { due: now, later } = owingRows(all);
    expect(seqs(now)).toEqual([4, 5, 3]);
    expect(seqs(later)).toEqual([2]);
  });

  it("has a place for each address that names a part", () => {
    expect(partOf("qua-han")).toBe(PAYMENT_PARTS.due);
    expect(partOf("chua-den-han")).toBe(PAYMENT_PARTS.later);
    expect(partOf("da-tra")).toBe(PAYMENT_PARTS.paid);
    expect(partOf("can-tra")).toBeNull();
    expect(partOf("tat-ca")).toBeNull();
  });

  it("leaves the paid and the cancelled ones to their folds, which two addresses open", () => {
    expect(seqs(closedRows(all, "PAID"))).toEqual([1]);
    expect(seqs(closedRows(all, "CANCELLED"))).toEqual([6]);
    expect(opensPaid("da-tra")).toBe(true);
    expect(opensPaid("tat-ca")).toBe(true);
    expect(opensPaid("qua-han")).toBe(false);
  });
});

describe("paymentsTotals", () => {
  it("sums what is due now, and of it what is overdue and what goods wait for", () => {
    expect(paymentsTotals(all)).toEqual({
      dueNow: { amount: 604_900, count: 3 },
      overdue: { amount: 254_900, count: 1 },
      overdueCredit: { amount: 254_900, count: 1 },
      holding: { amount: 50_000, count: 1 },
      later: { amount: 200_000, count: 1 },
      nextDay: "2099-12-01",
    });
  });

  it("is zero when nothing is owed", () => {
    expect(paymentsTotals([paid, cancelled])).toEqual({
      dueNow: { amount: 0, count: 0 },
      overdue: { amount: 0, count: 0 },
      overdueCredit: { amount: 0, count: 0 },
      holding: { amount: 0, count: 0 },
      later: { amount: 0, count: 0 },
      nextDay: null,
    });
  });
});

describe("dueWords", () => {
  const say = (rows: Parameters<typeof paymentsTotals>[0]) =>
    dueWords(paymentsTotals(rows), (amount) => `${amount}đ`);

  it("says how much is late, what goods wait for and the nearest day", () => {
    expect(say(all)).toBe(
      "254900đ đã quá hạn. Hợp đồng mới được gửi sau khi khoản này được thanh toán. 1 đợt cần trả để chúng tôi giao hàng. Hạn gần nhất 01/12/2099.",
    );
  });

  it("does not repeat the whole amount when all of it is late", () => {
    const signing = { ...overdue, milestone: "ON_SIGNING" as const };
    expect(say([signing])).toBe("Đợt này đã quá hạn.");
    expect(say([signing, { ...signing, seq: 5 }])).toBe("Cả 2 đợt đã quá hạn.");
  });

  it("tells what is late on credit apart, the only part that holds a new contract back", () => {
    expect(say([overdue, { ...overdue, milestone: "ON_SIGNING", outstanding: 100 }])).toBe(
      "255000đ đã quá hạn, gồm 254900đ trong công nợ. Hợp đồng mới được gửi sau khi khoản này được thanh toán.",
    );
  });

  it("looks ahead when nothing is due, and is silent when nothing is owed", () => {
    expect(say([paid, notDue])).toBe("Còn 1 đợt chưa đến hạn, tổng 200000đ.");
    expect(say([paid])).toBeNull();
  });
});
