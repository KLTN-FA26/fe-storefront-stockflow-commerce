import { describe, expect, it, vi } from "vitest";

import { settle } from "@/test/fake-backend";

import type { DesignMockState } from "./design-rows";
import { MOCK_DESIGN_IDS } from "./design-seed";
import { createMemoryStorage } from "./design-storage";
import { createDesignMockStore } from "./design-store";

// The quote-request rules of the design mock that no route shows on its own: nothing seeded, what a
// deleted draft does to its project's open request (it leaves it; emptied, the request closes, BE
// PR #560), and snapshots stored before `version` or with the single design's requests.

const NOW = new Date("2026-11-18T03:00:00Z");
const { returned, approved } = MOCK_DESIGN_IDS;

async function storeWithStorage() {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const storage = createMemoryStorage();
  let ids = 0;
  const store = await createDesignMockStore({
    storage,
    now: () => NOW,
    newId: () => `5e5e0000-0000-4000-8000-${(0x2000 + ids++).toString(16).padStart(12, "0")}`,
    readImageSize: async () => ({ widthPx: 10, heightPx: 10 }),
    toUrl: (key) => `blob:test/${key}`,
  });
  await store.get(returned); // seeds the storage
  const rows = async () => ((await storage.load())?.rows ?? {}) as DesignMockState;
  return { store, storage, rows };
}

/** A project with the approved design and the returned draft, and its open request over `lines`. */
async function projectAsking(
  store: Awaited<ReturnType<typeof storeWithStorage>>["store"],
  lines: Array<{ designId: string; cartons: number }>,
) {
  const { id } = settle(await store.createProject({ name: "Bộ ly" })).data as { id: string };
  settle(await store.addToProject(id, { designId: approved }));
  settle(await store.addToProject(id, { designId: returned }));
  const asked = settle(await store.addProjectQuoteLines(id, { lines }));
  return { id, request: asked.data as { id: string; version: number } };
}

const requestOf = async (rows: () => Promise<DesignMockState>, requestId: string) =>
  (await rows()).projectQuoteRequests.find((request) => request.id === requestId);

/** Deletes the returned draft at the version it has now. */
async function deleteReturned(store: Awaited<ReturnType<typeof storeWithStorage>>["store"]) {
  const { version } = settle(await store.get(returned)).data as { version: number };
  const removed = await store.remove(returned, { version });
  expect(removed.status).toBe(200);
}

describe("design mock quote requests", () => {
  it("seeds no request: no seeded design is in a project", async () => {
    const { rows } = await storeWithStorage();
    const state = await rows();
    expect(state.projectQuoteRequests).toEqual([]);
    expect(state).not.toHaveProperty("quoteRequests");
  });

  it("drops a deleted draft from its project's open request and moves its version", async () => {
    const { store, rows } = await storeWithStorage();
    const { request } = await projectAsking(store, [
      { designId: approved, cartons: 10 },
      { designId: returned, cartons: 3 },
    ]);

    await deleteReturned(store);
    expect(await requestOf(rows, request.id)).toMatchObject({
      status: "OPEN",
      version: request.version + 1,
      lines: [{ designId: approved, cartons: 10 }],
    });
  });

  it("closes the request, by nobody, when the deleted draft was its only line", async () => {
    const { store, rows } = await storeWithStorage();
    const { request } = await projectAsking(store, [{ designId: returned, cartons: 3 }]);

    await deleteReturned(store);
    expect(await requestOf(rows, request.id)).toMatchObject({
      status: "CLOSED",
      version: 1,
      lines: [],
      closedAt: NOW.toISOString(),
      closedBy: null,
    });
  });

  it("reads a request stored before `version` as version 0, and drops the single design's requests", async () => {
    const { store, storage, rows } = await storeWithStorage();
    const { id, request } = await projectAsking(store, [{ designId: approved, cartons: 10 }]);
    const state = await rows();
    const older = {
      ...state,
      quoteRequests: [{ id: "old", designId: approved, cartons: 1, status: "OPEN" }],
      projectQuoteRequests: state.projectQuoteRequests.map(({ version: _v, ...row }) => row),
    };
    await storage.save({ rows: older });

    const listed = settle(await store.projectQuoteRequests(id));
    expect(listed.data).toEqual([expect.objectContaining({ id: request.id, version: 0 })]);
    // The next write saves the state without the single design's requests.
    settle(
      await store.addProjectQuoteLines(id, {
        lines: [{ designId: approved, cartons: 11, whenAlreadyAsked: "REPLACE" }],
      }),
    );
    const saved = await rows();
    expect(saved).not.toHaveProperty("quoteRequests");
    expect(saved.projectQuoteRequests[0]).toMatchObject({ version: 1 });
  });
});

// Kế hoạch 2 §C: the dates a customer suggests, the BE's way.
describe("design mock quote requests: desiredDeliveryDates", () => {
  it("keeps the dates sorted, the first as desiredDeliveryDate, and answers them", async () => {
    const { store } = await storeWithStorage();
    const { id } = settle(await store.createProject({ name: "Bộ ly" })).data as { id: string };
    settle(await store.addToProject(id, { designId: approved }));
    const asked = await store.addProjectQuoteLines(id, {
      lines: [{ designId: approved, cartons: 10 }],
      desiredDeliveryDate: "2026-12-20",
      desiredDeliveryDates: ["2026-12-20", "2026-12-01"],
    });
    expect(asked.status).toBe(201);
    expect(settle(asked).data).toMatchObject({
      desiredDeliveryDate: "2026-12-01",
      desiredDeliveryDates: ["2026-12-01", "2026-12-20"],
    });
    // One date only: the list goes, and the answer has no such field.
    const edited = settle(
      await store.editProjectQuote(id, {
        lines: [{ designId: approved, cartons: 10 }],
        desiredDeliveryDate: "2026-12-05",
      }),
    ).data as Record<string, unknown>;
    expect(edited.desiredDeliveryDate).toBe("2026-12-05");
    expect(edited).not.toHaveProperty("desiredDeliveryDates");
  });

  it("refuses a past or repeated date on that date, and more than 20 on the list", async () => {
    const { store } = await storeWithStorage();
    const { id } = settle(await store.createProject({ name: "Bộ ly" })).data as { id: string };
    settle(await store.addToProject(id, { designId: approved }));
    const lines = [{ designId: approved, cartons: 10 }];
    const fieldsOf = async (dates: string[]) => {
      const refused = await store.addProjectQuoteLines(id, { lines, desiredDeliveryDates: dates });
      expect(refused.status).toBe(400);
      const body = refused.data as { fieldErrors: Array<{ field: string }> };
      return body.fieldErrors.map((error) => error.field);
    };
    expect(await fieldsOf(["2026-12-01", "2026-11-17"])).toEqual(["desiredDeliveryDates[1]"]);
    expect(await fieldsOf(["2026-12-01", "2026-12-01"])).toEqual(["desiredDeliveryDates[1]"]);
    const many = Array.from({ length: 21 }, (_, i) => `2027-01-${String(i + 1).padStart(2, "0")}`);
    expect(await fieldsOf(many)).toEqual(["desiredDeliveryDates"]);
  });
});

describe("design mock quote requests: desiredBatchCount (HOP-DONG-API 18/12 §10)", () => {
  it("keeps a count asked with one date, fills it from several dates, and refuses a mismatch", async () => {
    const { store } = await storeWithStorage();
    const { id } = settle(await store.createProject({ name: "Bộ ly" })).data as { id: string };
    settle(await store.addToProject(id, { designId: approved }));
    const lines = [{ designId: approved, cartons: 10 }];
    const asked = settle(
      await store.addProjectQuoteLines(id, {
        lines,
        desiredDeliveryDate: "2026-12-20",
        desiredBatchCount: 3,
      }),
    ).data as Record<string, unknown>;
    expect(asked.desiredBatchCount).toBe(3);
    const filled = settle(
      await store.editProjectQuote(id, {
        lines,
        desiredDeliveryDates: ["2026-12-01", "2026-12-20"],
      }),
    ).data as Record<string, unknown>;
    expect(filled.desiredBatchCount).toBe(2);
    const refused = await store.addProjectQuoteLines(id, {
      lines,
      desiredDeliveryDates: ["2026-12-01", "2026-12-20"],
      desiredBatchCount: 3,
    });
    expect(refused.status).toBe(400);
    const body = refused.data as { fieldErrors: Array<{ field: string }> };
    expect(body.fieldErrors.map((error) => error.field)).toEqual(["desiredBatchCount"]);
  });
});
