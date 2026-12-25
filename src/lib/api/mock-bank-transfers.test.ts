import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  customerTransferDtoSchema,
  getMyInstallment,
  listMyBankTransfers,
} from "@/lib/installments";

import { api } from "./client";
import { __resetMockAdapterForTests, activateMockAdapter } from "./mock-adapter";

const originalAdapter = api.defaults.adapter;
beforeEach(() => {
  vi.spyOn(Math, "random").mockReturnValue(0.5);
  vi.spyOn(console, "info").mockImplementation(() => {});
  activateMockAdapter();
});
afterEach(() => {
  __resetMockAdapterForTests();
  if (originalAdapter) api.defaults.adapter = originalAdapter;
  else delete api.defaults.adapter;
  vi.restoreAllMocks();
});

describe("K10 mock and API boundary", () => {
  it("serves recorded transfers newest first and filters/page through the real adapter", async () => {
    const all = await listMyBankTransfers({ size: 20 });
    // Only installments with money paid have a transfer: no 0 ₫ row.
    expect(all.items.length).toBeGreaterThanOrEqual(2);
    expect(
      all.items.every((row) => row.status === "RECORDED" && row.receiptNumber && row.amount > 0),
    ).toBe(true);
    const times = all.items.map((row) => row.transactionAt);
    expect(times).toEqual([...times].sort().reverse());
    // A transfer and the installment it paid tell the same day and the same money.
    const paid = await Promise.all(
      all.items.map((row) => getMyInstallment(row.matchedInstallments[0]!.installmentId)),
    );
    expect(paid.map(({ paidAmount }) => paidAmount)).toEqual(all.items.map((row) => row.amount));
    expect(paid.map(({ receipts }) => receipts?.[0]?.receivedOn)).toEqual(
      times.map((time) => time.slice(0, 10)),
    );
    const match = all.items[0]!.matchedInstallments[0]!;
    const filtered = await listMyBankTransfers({
      orderId: match.orderId,
      installmentId: match.installmentId,
    });
    expect(filtered.items).toEqual([all.items[0]]);
    const missing = await listMyBankTransfers({ orderId: "unknown" });
    expect(missing.items).toEqual([]);
    const second = await listMyBankTransfers({ page: 1, size: 1 });
    expect(second.items).toEqual([all.items[1]]);
    expect(second.hasPrevious).toBe(true);
    expect(second.hasNext).toBe(all.items.length > 2);
  });

  it("accepts omitted nullable labels, tolerates an unknown status and rejects a malformed time/amount", () => {
    const row = {
      id: "ba000000-0000-4000-8000-000000000001",
      transactionAt: "2026-12-03T03:15:00Z",
      amount: 100_000,
      status: "RECORDED",
      matchedInstallments: [],
    };
    expect(customerTransferDtoSchema.safeParse(row).success).toBe(true);
    expect(customerTransferDtoSchema.parse({ ...row, status: "APPLIED" }).status).toBe("UNKNOWN");
    for (const overrides of [{ transactionAt: "yesterday" }, { amount: "100000" }]) {
      expect(customerTransferDtoSchema.safeParse({ ...row, ...overrides }).success).toBe(false);
    }
  });
});
