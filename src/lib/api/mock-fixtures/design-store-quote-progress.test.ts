import { describe, expect, it, vi } from "vitest";

import { quoteRequestProgressDtoSchema } from "@/features/quote-request-progress/schemas";
import { settle } from "@/test/fake-backend";

import { MOCK_DESIGN_IDS, MOCK_PROJECT_IDS } from "./design-seed";
import { createMemoryStorage } from "./design-storage";
import { createDesignMockStore } from "./design-store";

const NOW = new Date("2026-12-18T03:00:00Z");
const { returned, approved } = MOCK_DESIGN_IDS;

async function store(storage = createMemoryStorage(), seedProjects = false) {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  let ids = 0;
  const created = await createDesignMockStore({
    storage,
    seedProjects,
    now: () => NOW,
    newId: () => `5e5e0000-0000-4000-8000-${(0x3000 + ids++).toString(16).padStart(12, "0")}`,
    readImageSize: async () => ({ widthPx: 10, heightPx: 10 }),
    toUrl: (key) => `blob:test/${key}`,
  });
  await created.get(returned);
  return created;
}

async function asking(s: Awaited<ReturnType<typeof store>>, designIds: string[]) {
  const { id } = settle(await s.createProject({ name: "Bộ ly" })).data as { id: string };
  for (const designId of designIds) settle(await s.addToProject(id, { designId }));
  const asked = settle(
    await s.addProjectQuoteLines(id, {
      lines: designIds.map((designId) => ({ designId, cartons: 10 })),
    }),
  );
  return (asked.data as { id: string }).id;
}

const progressOf = async (s: Awaited<ReturnType<typeof store>>, requestId: string) =>
  quoteRequestProgressDtoSchema.parse(settle(await s.quoteRequestProgress(requestId)).data);

describe("design mock quote request progress", () => {
  it("waits for Sales to confirm once every design is approved, in the BE's customer shape", async () => {
    const s = await store();
    const progress = await progressOf(s, await asking(s, [approved]));
    expect(progress.steps.map((step) => step.state)).toEqual([
      "DONE",
      "DONE",
      "CURRENT",
      "TODO",
      "TODO",
    ]);
    expect(progress.steps[2]).toMatchObject({ key: "PREPARING_QUOTE", phase: "CONFIRMING" });
  });

  it("waits for the customer while a design is back with them", async () => {
    const s = await store();
    const progress = await progressOf(s, await asking(s, [approved, returned]));
    expect(progress.steps[0]).toMatchObject({
      state: "CURRENT",
      holder: { role: "CUSTOMER" },
      done: 1,
      total: 2,
    });
  });

  it("is with Sales while a design waits for them, before one back with the customer", async () => {
    const storage = createMemoryStorage();
    const s = await store(storage);
    const requestId = await asking(s, [approved, returned]);
    // the returned draft sent again: SALES_REVIEW, as the BE's project submission leaves it
    const snapshot = await storage.load();
    const designs = (snapshot?.rows as { designs: { id: string; status: string }[] }).designs;
    designs.find((d) => d.id === returned)!.status = "SALES_REVIEW";
    await storage.save(snapshot!);
    const progress = await progressOf(s, requestId);
    expect(progress.steps[0]).toMatchObject({
      key: "SALES_REVIEW",
      state: "CURRENT",
      holder: { role: "SALES" },
      done: 1,
      total: 2,
    });
  });

  it("is being drafted once Sales quoted it, and names no quote the customer was not sent", async () => {
    const s = await store();
    const requestId = await asking(s, [approved]);
    settle(await s.simulateQuoteProjectRequest(requestId));
    const progress = await progressOf(s, requestId);
    expect(progress.steps[2]).toMatchObject({ state: "CURRENT", phase: "DRAFTING" });
    expect(progress.quoteId).toBeUndefined();
  });

  it("waits for the customer's answer once the quote was sent, and names that quote", async () => {
    const s = await store(createMemoryStorage(), true);
    const [request] = settle(await s.projectQuoteRequests(MOCK_PROJECT_IDS.cups)).data as {
      id: string;
    }[];
    const progress = await progressOf(s, request!.id);
    expect(progress.quoteNumber).toBe("QT-20261118-0105");
    expect(progress.steps.map((step) => step.state)).toEqual([
      "DONE",
      "DONE",
      "DONE",
      "CURRENT",
      "TODO",
    ]);
    expect(progress.steps[3]).toMatchObject({ key: "SENT", holder: { role: "CUSTOMER" } });
  });

  it("answers 404 for a request it does not hold", async () => {
    const s = await store();
    expect((await s.quoteRequestProgress("5e5e0000-0000-4000-8000-00000000ffff")).status).toBe(404);
  });
});
