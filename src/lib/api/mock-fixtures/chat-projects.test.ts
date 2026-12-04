import { describe, expect, it } from "vitest";

import { projectDossierSchema } from "@/features/chat/project-dossier-schemas";
import { chatConversationDtoSchema } from "@/features/chat/schemas";

import { createMockChatStore } from "./chat";

const MOCK_CUSTOMER = { id: "c0ffee00-0000-4000-8000-000000000010" };

const projectId = "11111111-1111-4111-8111-111111111111";
const requestId = "22222222-2222-4222-8222-222222222222";
const unwrap = (result: { data: unknown }) => {
  const envelope = result.data;
  if (!envelope || typeof envelope !== "object" || !("data" in envelope))
    throw Error("fixture envelope");
  return envelope.data;
};

describe("project chat mock contract", () => {
  it("ignores fresh and returns the same general conversation", () => {
    const store = createMockChatStore({ customerId: MOCK_CUSTOMER.id, owns: () => true });
    const first = chatConversationDtoSchema.parse(unwrap(store.open({})));
    const second = chatConversationDtoSchema.parse(unwrap(store.open({ fresh: true })));
    expect(second.id).toBe(first.id);
  });
  it("routes project cards to the project's conversation and exposes its dossier", () => {
    const store = createMockChatStore({ customerId: MOCK_CUSTOMER.id, owns: () => true });
    const first = chatConversationDtoSchema.parse(
      unwrap(store.open({ contextKind: "DESIGN_PROJECT", contextId: projectId })),
    );
    store.onEvent({
      type: "PROJECT_QUOTE_REQUESTED",
      created: true,
      payload: {
        scope: "PROJECT",
        projectId,
        projectName: "Bộ ly",
        requestId,
        status: "OPEN",
        lines: [],
        merge: { state: "PENDING", quoteNumber: "QT-1" },
      },
    });
    const dossier = projectDossierSchema.parse(unwrap(store.dossier(projectId)));
    expect(dossier.requests[0]?.card?.conversationId).toBe(first.id);
    expect(dossier.requests[0]?.merge?.state).toBe("PENDING");
    const page = unwrap(store.list({ projectId }));
    expect(page).toMatchObject({
      items: [
        { id: first.id, project: { id: projectId }, latestStatus: { cardKind: "QUOTE_REQUEST" } },
      ],
      totalElements: 1,
    });
  });
  it("returns 404 CHAT_CONTEXT_NOT_FOUND for a project that is not the customer's", () => {
    const store = createMockChatStore({ customerId: MOCK_CUSTOMER.id, owns: () => false });
    const refused = store.dossier(projectId);
    expect(refused.status).toBe(404);
    expect(refused.data).toMatchObject({ errorCode: "CHAT_CONTEXT_NOT_FOUND" });
  });

  it("answers 200 with the project for the customer's own project with no conversation (BE)", () => {
    const store = createMockChatStore({ customerId: MOCK_CUSTOMER.id, owns: () => true });
    const dossier = projectDossierSchema.parse(unwrap(store.dossier(projectId)));
    expect(dossier.project.id).toBe(projectId);
    expect(dossier.requests).toEqual([]);
  });
});
