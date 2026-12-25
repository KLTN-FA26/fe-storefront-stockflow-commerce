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
  it("reads the goods of an order as a request of the project they were designed in", async () => {
    const delivered = await getReorderDraft("0b7d3c1e-0000-4000-8000-000000000005");
    expect(
      delivered.projects[0]?.lines.map((line) => [line.designName, line.cartons, line.requestable]),
    ).toEqual([
      ["Ly trà trái cây", 20, true],
      ["Ly kraft cà phê nóng", 8, true],
      ["Túi mang đi cỡ vừa", 40, true],
    ]);
    // Closed since, which is no reason to refuse: a closed project still takes designs already approved.
    expect(delivered.projects[0]?.projectStatus).toBe("ARCHIVED");
    // A returned order can be asked for again too, each of its goods by a design of its own.
    const returned = await getReorderDraft("0b7d3c1e-0000-4000-8000-000000000008");
    const lines = returned.projects[0]?.lines ?? [];
    expect(lines.every((line) => line.requestable)).toBe(true);
    expect(new Set(lines.map((line) => line.designId)).size).toBe(lines.length);
  });

  it("answers 404 NOT_FOUND for an order the customer does not have", async () => {
    await expect(getReorderDraft("0b7d3c1e-0000-4000-8000-0000000009ff")).rejects.toMatchObject({
      status: 404,
      code: "NOT_FOUND",
    });
  });
});
