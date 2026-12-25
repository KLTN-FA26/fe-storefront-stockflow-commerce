/** P8 (hợp đồng API P8 §A; 15 BR-38, BR-34): đợt gốc / đợt con "phần còn lại", đến hạn vì giữ hàng chờ khách. */
import { describe, expect, it } from "vitest";

import { installmentDtoSchema } from "../schemas";
import {
  installmentDueNote,
  installmentNumber,
  installmentShortName,
  installmentTitle,
  withRemaindersAfterOriginals,
} from "../selectors";
import { beInstallment } from "./fixtures";

const ORIGINAL_ID = "6c7d8e9f-0000-4000-8000-000000000002";
const original = installmentDtoSchema.parse(
  beInstallment({
    installmentId: ORIGINAL_ID,
    seq: 2,
    name: "Thanh toán sau giao",
    milestone: "AFTER_DELIVERY",
    deliveryBatchSeq: 1,
    status: "DUE",
    splitRole: "ORIGINAL",
  }),
);
const {
  dueDate: _due,
  reachedAt: _reached,
  ...waiting
} = beInstallment({
  installmentId: "6c7d8e9f-0000-4000-8000-000000000042",
  seq: 42,
  name: "Thanh toán sau giao - phần còn lại",
  milestone: "AFTER_DELIVERY",
  deliveryBatchSeq: 1,
  amount: 40_000,
  paidAmount: 0,
  outstanding: 40_000,
  status: "NOT_DUE",
  splitRole: "REMAINDER",
  parentInstallmentId: ORIGINAL_ID,
  parentSeq: 2,
});
const remainder = installmentDtoSchema.parse(waiting);

describe("đợt con 'phần còn lại' (15 BR-38)", () => {
  it("đọc các trường tách đợt; vai trò lạ thành UNKNOWN, BE cũ không gửi vẫn đọc được", () => {
    expect(remainder.splitRole).toBe("REMAINDER");
    expect(remainder.parentSeq).toBe(2);
    expect(installmentDtoSchema.parse(beInstallment({ splitRole: "X" })).splitRole).toBe("UNKNOWN");
    expect(installmentDtoSchema.parse(beInstallment()).splitRole).toBeUndefined();
  });

  it("mang số của đợt gốc, không phải 'Đợt 42'", () => {
    expect(installmentNumber(42)).toBe(2);
    expect(installmentNumber(2)).toBe(2);
    expect(installmentTitle(remainder)).toBe("Đợt 2 · Thanh toán sau giao - phần còn lại");
    expect(installmentShortName(remainder)).toBe("Đợt 2 - phần còn lại");
    expect(installmentTitle({ ...remainder, name: "Thanh toán sau giao" })).toBe(
      "Đợt 2 · Thanh toán sau giao - phần còn lại",
    );
  });

  it("nói rõ chưa có hạn tới khi đợt giao được giao đủ", () => {
    expect(installmentDueNote(remainder)).toMatch(
      /Chưa có hạn thanh toán: chỉ đến hạn khi đợt giao 1 được giao đủ/,
    );
    // Đã đến hạn (giao bù xong) hay đã trả: không còn câu chờ.
    expect(installmentDueNote({ ...remainder, dueDate: "2026-12-30", status: "DUE" })).toBeNull();
    expect(installmentDueNote({ ...remainder, status: "PAID" })).toBeNull();
    expect(installmentDueNote(original)).toBeNull();
  });

  it("đến hạn vì Sale giữ hàng chờ khách thì nói vì sao (15 BR-34)", () => {
    expect(installmentDueNote({ ...original, dueBasis: "HOLD_FOR_CUSTOMER" })).toMatch(
      /giữ hàng chờ Quý khách/,
    );
  });

  it("xếp đợt con ngay sau đợt gốc, kể cả sau các khoản phí", () => {
    const fee = installmentDtoSchema.parse(
      beInstallment({
        installmentId: "6c7d8e9f-0000-4000-8000-000000000021",
        seq: 21,
        milestone: "FAILED_TRIP_FEE",
      }),
    );
    const first = installmentDtoSchema.parse(beInstallment());
    expect(
      withRemaindersAfterOriginals([first, original, fee, remainder]).map((row) => row.seq),
    ).toEqual([1, 2, 42, 21]);
    // Đợt gốc không có trong danh sách: đợt con giữ chỗ cũ.
    expect(withRemaindersAfterOriginals([first, remainder]).map((row) => row.seq)).toEqual([1, 42]);
  });
});
