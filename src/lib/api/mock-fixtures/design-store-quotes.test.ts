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
