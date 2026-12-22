import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { activateMockAdapter } from "@/lib/api/mock-adapter";
import { signIn, signOut } from "@/test/render";

import { getReorderDraft } from "../reorder-draft";

// The mock's reorder draft passes the FE schema, and an order the customer does not see is a 404 NOT_FOUND
// (HOP-DONG-API-B §B6). Lives on the feature side: lib may not import features.
activateMockAdapter();
beforeEach(() => {
  vi.spyOn(Math, "random").mockReturnValue(0.5); // no simulated 5% error
  signIn();
});
afterEach(() => {
  signOut();
  vi.restoreAllMocks();
});

describe("mock reorder draft", () => {
  it("reads a delivered order as the cups project's request", async () => {
    const draft = await getReorderDraft("0b7d3c1e-0000-4000-8000-000000000005");
    expect(draft.projects[0]?.lines.filter((line) => line.requestable)).toHaveLength(1);
    expect(draft.withoutProject[0]?.blockedReason).toBe("NO_DESIGN");
  });

  it("answers 404 NOT_FOUND for an order the customer does not have", async () => {
    await expect(getReorderDraft("0b7d3c1e-0000-4000-8000-0000000009ff")).rejects.toMatchObject({
      status: 404,
      code: "NOT_FOUND",
    });
  });
});
