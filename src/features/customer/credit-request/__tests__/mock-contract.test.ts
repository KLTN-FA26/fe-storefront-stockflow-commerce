import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { activateMockAdapter } from "@/lib/api/mock-adapter";
import { signIn, signOut } from "@/test/render";

import {
  getCreditRequest,
  listMyCreditRequests,
  submitCreditRequest,
  withdrawCreditRequest,
} from "../api";

// The mock serves the credit requests (UX round 3, K16: the account page failed to load them); its
// answers pass the FE schemas. Lives on the feature side: lib may not import features.
activateMockAdapter();

beforeEach(() => {
  signIn();
  vi.spyOn(Math, "random").mockReturnValue(0.5);
});
afterEach(() => {
  signOut();
  vi.restoreAllMocks();
});

describe("mock credit requests (BE CreditRequestController)", () => {
  it("lists the customer's requests newest first, and opens one", async () => {
    const page = await listMyCreditRequests();
    expect(page.items.map((r) => r.status)).toEqual(["APPROVED", "REJECTED"]);
    const approved = await getCreditRequest(page.items[0]!.id);
    expect(approved.approvedLimit).toBe(150_000_000);
    expect(approved.files).toHaveLength(1);
    await expect(getCreditRequest("no-such-request")).rejects.toMatchObject({
      status: 404,
      code: "CREDIT_REQUEST_NOT_FOUND",
    });
  });

  it("files one open request at a time, and withdraws it at its version", async () => {
    const filed = await submitCreditRequest({ requestedLimit: 40_000_000, requestedTermDays: 30 });
    expect(filed.status).toBe("SUBMITTED");
    await expect(
      submitCreditRequest({ requestedLimit: 10_000_000, requestedTermDays: 15 }),
    ).rejects.toMatchObject({ status: 409, code: "CREDIT_REQUEST_ALREADY_OPEN" });
    await expect(
      withdrawCreditRequest({ id: filed.id, version: filed.version + 1 }),
    ).rejects.toMatchObject({ status: 409, code: "OPTIMISTIC_LOCK" });
    const withdrawn = await withdrawCreditRequest({ id: filed.id, version: filed.version });
    expect(withdrawn.status).toBe("WITHDRAWN");
  });
});
