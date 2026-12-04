import { describe, expect, it, vi } from "vitest";

import { settle } from "@/test/fake-backend";

import { quoteShippingAddresses } from "./customer-addresses";
import { MOCK_DESIGN_IDS } from "./design-seed";
import { createMemoryStorage } from "./design-storage";
import { createDesignMockStore } from "./design-store";

import type { MockResult } from "./design-rows";

// The merge ask as BE's QuoteRequestMergeService.askMerge / ProjectDealsAdapter.askMerge answer it,
// and quote-options' deals (BE DesignProjectQuoteRequestService.options).

const NOW = new Date("2026-11-18T03:00:00Z");
const { returned, approved } = MOCK_DESIGN_IDS;

type Deal = { quoteId: string; quoteVersion: number; mergeable: boolean; pendingMergeAsk?: string };
type Options = {
  deals: Deal[];
  designs: Array<{ designId: string; alreadyOn: Array<{ where: string; requestId?: string }> }>;
};

async function project() {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  let ids = 0;
  const store = await createDesignMockStore({
    storage: createMemoryStorage(),
    now: () => NOW,
    newId: () => `5e5e0000-0000-4000-8000-${(0x3000 + ids++).toString(16).padStart(12, "0")}`,
    readImageSize: async () => ({ widthPx: 10, heightPx: 10 }),
    toUrl: (key) => `blob:test/${key}`,
  });
  const { id } = settle(await store.createProject({ name: "Bộ ly" })).data as { id: string };
  settle(await store.addToProject(id, { designId: approved }));
  settle(await store.addToProject(id, { designId: returned }));
  const options = async (deliveryAddressId?: string) =>
    settle(await store.projectQuoteOptions(id, deliveryAddressId)).data as Options;
  const merge = (body: Record<string, unknown>) => store.addProjectQuoteLines(id, body);
  return { store, id, options, merge };
}

const errorOf = (result: MockResult) =>
  result.data as { errorCode: string; details?: Record<string, unknown> };

describe("design mock merge ask (flow audit §4)", () => {
  it("offers a mergeable deal with its quoteVersion", async () => {
    const { options } = await project();
    const [deal] = (await options()).deals;
    expect(deal).toMatchObject({ kind: "QUOTE", mergeable: true, quoteVersion: 1 });
    const other = quoteShippingAddresses().find((a) => !a.defaultAddress);
    if (!other) throw new Error("the mock has a second shipping address");
    expect((await options(other.addressId)).deals[0]).toMatchObject({
      mergeable: false,
      notMergeableReason: "OTHER_ADDRESS",
    });
  });

  it("refuses a MERGE without quoteVersion: 400 VALIDATION_FAILED", async () => {
    const { options, merge } = await project();
    const [deal] = (await options()).deals;
    const refused = await merge({
      lines: [{ designId: approved, cartons: 5 }],
      destination: { kind: "MERGE", quoteId: deal?.quoteId },
    });
    expect(refused.status).toBe(400);
    expect(errorOf(refused).errorCode).toBe("VALIDATION_FAILED");
  });

  it("takes approved designs only: 409 DESIGN_NOT_APPROVED", async () => {
    const { options, merge } = await project();
    const [deal] = (await options()).deals;
    const refused = await merge({
      lines: [{ designId: returned, cartons: 5 }],
      destination: { kind: "MERGE", quoteId: deal?.quoteId, quoteVersion: deal?.quoteVersion },
    });
    expect(refused.status).toBe(409);
    expect(errorOf(refused)).toMatchObject({
      errorCode: "DESIGN_NOT_APPROVED",
      details: { designIds: [returned] },
    });
  });

  it("asks, moves the quote's version, and includes the ask's lines in alreadyOn", async () => {
    const { options, merge } = await project();
    const [deal] = (await options()).deals;
    const destination = { kind: "MERGE", quoteId: deal?.quoteId, quoteVersion: deal?.quoteVersion };
    const asked = await merge({ lines: [{ designId: approved, cartons: 5 }], destination });
    expect(asked.status).toBe(201);
    const after = await options();
    expect(after.deals[0]).toMatchObject({
      quoteVersion: 2,
      pendingMergeAsk: (settle(asked).data as { id: string }).id,
    });
    expect(after.designs.find((d) => d.designId === approved)?.alreadyOn).toEqual([
      expect.objectContaining({
        where: "MERGE_ASK",
        requestId: (settle(asked).data as { id: string }).id,
        quoteId: deal?.quoteId,
        cartons: 5,
      }),
    ]);

    // The same design again, no choice: BE's 409 (reason null), at the version read now.
    const again = await merge({
      lines: [{ designId: approved, cartons: 8 }],
      destination: { ...destination, quoteVersion: 2 },
    });
    expect(again.status).toBe(409);
    expect(errorOf(again)).toMatchObject({ errorCode: "QUOTE_REQUEST_DESIGN_ALREADY_ASKED" });
    const [conflict] = (errorOf(again).details?.conflicts ?? []) as Array<Record<string, unknown>>;
    expect(conflict).toMatchObject({
      where: "REQUEST",
      cartonsNow: 5,
      choices: ["REPLACE", "ADD"],
    });
    expect(conflict).not.toHaveProperty("reason");

    // A choice at the version read before the quote moved: QUOTE_MERGE_TARGET_CHANGED.
    const stale = await merge({
      lines: [{ designId: approved, cartons: 8, whenAlreadyAsked: "ADD" }],
      destination,
    });
    expect(stale.status).toBe(409);
    expect(errorOf(stale)).toMatchObject({
      errorCode: "QUOTE_MERGE_TARGET_CHANGED",
      details: { quoteVersion: 2 },
    });
  });

  it("refuses a quote that takes no ask from this address: QUOTE_MERGE_TARGET_INVALID", async () => {
    const { options, merge } = await project();
    const other = quoteShippingAddresses().find((a) => !a.defaultAddress);
    const [deal] = (await options(other?.addressId)).deals;
    const refused = await merge({
      lines: [{ designId: approved, cartons: 5 }],
      deliveryAddressId: other?.addressId,
      destination: { kind: "MERGE", quoteId: deal?.quoteId, quoteVersion: deal?.quoteVersion },
    });
    expect(refused.status).toBe(409);
    expect(errorOf(refused)).toMatchObject({
      errorCode: "QUOTE_MERGE_TARGET_INVALID",
      details: { reason: "OTHER_ADDRESS" },
    });
  });
});
