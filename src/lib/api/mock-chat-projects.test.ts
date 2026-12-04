import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { listMyConversations, openConversation } from "@/features/chat/api";
import { getProjectDossier } from "@/features/chat/project-dossier-api";

import { activateMockAdapter } from "./mock-adapter";
import { registerChatMockRoutes } from "./mock-chat";
import { createMockChatStore } from "./mock-fixtures/chat";
import { MOCK_FOREIGN_CONTEXT_ID } from "./mock-fixtures/chat-seed";

const projectId = "11111111-1111-4111-8111-111111111111";
beforeEach(() => {
  activateMockAdapter();
  vi.spyOn(Math, "random").mockReturnValue(0.5);
  registerChatMockRoutes(
    createMockChatStore({ customerId: "c0ffee00-0000-4000-8000-000000000010", owns: () => true }),
  );
});
afterEach(() => vi.restoreAllMocks());

describe("project chat routes", () => {
  it("opens the project scope once, filters by projectId and parses its dossier", async () => {
    const first = await openConversation({ contextKind: "DESIGN_PROJECT", contextId: projectId });
    const second = await openConversation({
      contextKind: "DESIGN_PROJECT",
      contextId: projectId,
      fresh: true,
    });
    expect(second.id).toBe(first.id);
    expect(
      (await listMyConversations({ page: 1, size: 20, projectId })).items.map((row) => row.id),
    ).toEqual([first.id]);
    expect((await getProjectDossier(projectId)).project.id).toBe(projectId);
  });

  it("preserves the backend 404 for an inaccessible dossier", async () => {
    await expect(getProjectDossier(MOCK_FOREIGN_CONTEXT_ID)).rejects.toMatchObject({
      status: 404,
    });
  });

  it("answers the customer's own project's dossier with no conversation yet", async () => {
    expect((await getProjectDossier(projectId)).project.id).toBe(projectId);
  });
});
