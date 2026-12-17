import { describe, expect, it, vi } from "vitest";

import { quoteRequestProgressDtoSchema } from "@/features/quote-request-progress/schemas";
import { settle } from "@/test/fake-backend";

import { MOCK_DESIGN_IDS } from "./design-seed";
import { createMemoryStorage } from "./design-storage";
import { createDesignMockStore } from "./design-store";

const NOW = new Date("2026-12-18T03:00:00Z");
const { returned, approved } = MOCK_DESIGN_IDS;

async function store() {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  let ids = 0;
  const created = await createDesignMockStore({
    storage: createMemoryStorage(),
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
  it("is being priced once every design is approved, in the BE's customer shape", async () => {
    const s = await store();
    const progress = await progressOf(s, await asking(s, [approved]));
    expect(progress.steps.map((step) => step.state)).toEqual([
      "DONE",
      "DONE",
      "CURRENT",
      "TODO",
      "TODO",
    ]);
    expect(progress.steps[2]).toMatchObject({ key: "PREPARING_QUOTE", phase: "PRICING" });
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

  it("is being drafted once Sales quoted it, and names no quote the customer was not sent", async () => {
    const s = await store();
    const requestId = await asking(s, [approved]);
    settle(await s.simulateQuoteProjectRequest(requestId));
    const progress = await progressOf(s, requestId);
    expect(progress.steps[2]).toMatchObject({ state: "CURRENT", phase: "DRAFTING" });
    expect(progress.quoteId).toBeUndefined();
  });

  it("answers 404 for a request it does not hold", async () => {
    const s = await store();
    expect((await s.quoteRequestProgress("5e5e0000-0000-4000-8000-00000000ffff")).status).toBe(404);
  });
});
