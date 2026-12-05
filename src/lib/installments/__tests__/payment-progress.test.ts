import { describe, expect, it } from "vitest";

import { customerContractSchema } from "@/features/customer/documents/contracts";
import { orderCardDtoSchema } from "@/features/order/order-line-schemas";
import { beCard } from "@/features/order/__tests__/fixtures";
import { installmentDtoSchema, orderInstallmentsDtoSchema } from "../schemas";
import { beInstallment, beOrderInstallments, CONTRACT_ID, ORDER_ID } from "./fixtures";

const progress = {
  installmentsPaid: 1,
  installmentsTotal: 3,
  nextDueDate: "2026-12-15",
  nextDueAmount: 21_000_000,
};
const contract = {
  id: CONTRACT_ID,
  contractNumber: "HD-1",
  status: "SIGNED",
  orderId: ORDER_ID,
  orderNumber: "SO-1",
  totalValue: 30_000_000,
};

describe("optional payment facts", () => {
  it.each([undefined, null, 0, 21_000_000])(
    "accepts receivedUnderReview=%s in list/detail rows and order installments",
    (receivedUnderReview) => {
      const row = beInstallment({
        ...(receivedUnderReview !== undefined ? { receivedUnderReview } : {}),
      });
      expect(installmentDtoSchema.parse(row).receivedUnderReview).toBe(receivedUnderReview);
      expect(
        orderInstallmentsDtoSchema.parse(beOrderInstallments({ installments: [row] }))
          .installments[0]?.receivedUnderReview,
      ).toBe(receivedUnderReview);
    },
  );

  it.each([
    {},
    { installmentsPaid: null, installmentsTotal: null, nextDueDate: null, nextDueAmount: null },
    progress,
    { installmentsPaid: 0, installmentsTotal: 0, nextDueDate: null, nextDueAmount: 0 },
  ])("accepts old, null and populated progress: %j", (fields) => {
    expect(orderCardDtoSchema.parse({ ...beCard, ...fields })).toMatchObject(fields);
    expect(customerContractSchema.parse({ ...contract, ...fields })).toMatchObject(fields);
  });

  it.each([undefined, null, "CHANGES_REQUESTED", "SIGNED", "NEW_STATUS"])(
    "accepts tolerant contract status %s",
    (contractStatus) => {
      expect(orderCardDtoSchema.parse({ ...beCard, contractStatus }).contractStatus).toBe(
        contractStatus === "NEW_STATUS" ? "UNKNOWN" : contractStatus,
      );
    },
  );
});
