import { describe, expect, it } from "vitest";

import { beInstallment } from "@/lib/installments/__tests__/fixtures";
import { installmentDtoSchema } from "@/lib/installments/schemas";

import { installmentStanding, installmentsBesidePlan } from "../contract-labels";

const installment = (over: Record<string, unknown> = {}) =>
  installmentDtoSchema.parse(beInstallment(over));

/** Nothing paid of it yet; its day is far enough that "today" never changes how it reads. */
const owed = (over: Record<string, unknown> = {}) =>
  installment({
    amount: 22_842_000,
    paidAmount: 0,
    outstanding: 22_842_000,
    status: "DUE",
    dueDate: "2099-12-24",
    paidAt: undefined,
    ...over,
  });

/** The label with plain spaces: money carries a no-break one. */
const standing = (of: ReturnType<typeof installment>) => {
  const { label, tone } = installmentStanding(of);
  return { label: label.replace(/\s/g, " "), tone };
};

describe("where an installment of the contract's plan stands", () => {
  it("says of a paid one that it is paid, and asks for nothing more", () => {
    expect(standing(installment({ dueDate: "2026-09-14" }))).toEqual({
      label: "Đã thanh toán",
      tone: "positive",
    });
  });

  it("asks for nothing of one with nothing left to pay, whatever its status says", () => {
    // Reduced to nothing after goods came back: the BE may still call it due.
    const { label } = standing(owed({ reducedAmount: 22_842_000, outstanding: 0 }));
    expect(label).not.toMatch(/còn|hạn ngày/);
  });

  it("names the day it is due", () => {
    expect(standing(owed()).label).toBe("Chờ thanh toán · hạn ngày 24/12/2099");
  });

  it("names what is left only once a part has come in: before that it is the amount above", () => {
    expect(standing(owed()).label).not.toMatch(/còn/);
    expect(
      standing(owed({ status: "PARTIALLY_PAID", paidAmount: 10_000_000, outstanding: 12_842_000 }))
        .label,
    ).toBe("Đã trả một phần · còn 12.842.000 ₫ · hạn ngày 24/12/2099");
  });

  it("tells a late one apart, in words and in its tone", () => {
    expect(standing(owed({ dueDate: "2026-09-14", overdue: true }))).toEqual({
      label: "Quá hạn · hạn ngày 14/09/2026",
      tone: "danger",
    });
  });

  it("claims no day for one that no milestone has reached yet", () => {
    expect(standing(owed({ status: "NOT_DUE", dueDate: undefined })).label).toBe("Chưa đến hạn");
  });
});

describe("what the order asks for beside the contract's plan", () => {
  const plan = [{ seq: 1 }, { seq: 2 }];
  const seqs = (list: { seq: number }[]) => list.map(({ seq }) => seq);

  it("is a fee opened since the contract was signed, not what its plan lists already", () => {
    const fee = owed({ seq: 21, name: "Failed delivery fee", milestone: "FAILED_TRIP_FEE" });
    expect(seqs(installmentsBesidePlan([installment(), owed({ seq: 2 }), fee], plan))).toEqual([
      21,
    ]);
  });

  it("leaves out a fee that was called off", () => {
    expect(installmentsBesidePlan([owed({ seq: 21, status: "CANCELLED" })], plan)).toEqual([]);
  });
});
