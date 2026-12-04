import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { STORE_ROUTES } from "@/constants/routes";

import { api } from "@/lib/api/client";
import { renderWithProviders } from "@/test/render";

import { Button } from "@/components/ui/button";

import { ThreadSidePanel } from "../components/thread-context-panel";
import { chatConversationDtoSchema } from "../schemas";

import { conversationJson, CONVERSATION_ID } from "./fixtures";

// The general conversation "Trao đổi chung" asks a quote too: the design feature's project picker
// sits in its context panel, and once sent the customer lands in that project's conversation.

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn(), back: vi.fn() }),
  usePathname: () => "/chat/general",
}));
vi.mock("../components/project-dossier", () => ({ ProjectDossier: () => null }));

const PROJECT_ID = "5a1e0000-0000-4000-8000-0000000000aa";
const general = conversationJson({ id: "general", subject: null });
const projectRow = conversationJson({
  id: "conv-a",
  project: { id: CONVERSATION_ID, name: "Bộ ly mùa hè" },
});

function serve(permissions: string[]) {
  return vi.spyOn(api, "get").mockImplementation(async (url) => ({
    data:
      url === "/identity/me/permissions"
        ? { roles: ["CUSTOMER"], permissions, dataScope: "OWN" }
        : {},
  }));
}

/** Stands in for the design feature's picker the workspace passes: one button that "sends". */
function renderTop(row: Record<string, unknown> = general) {
  return renderWithProviders(
    <ThreadSidePanel
      conversation={chatConversationDtoSchema.parse(row)}
      contractOrders={{}}
      renderProjectActions={() => <p>project actions</p>}
      renderGeneralQuote={(onSent) => (
        <Button onClick={() => onSent(PROJECT_ID)}>picker sends</Button>
      )}
    />,
  );
}

afterEach(() => {
  vi.restoreAllMocks();
  push.mockReset();
});

describe("Yêu cầu báo giá from the general conversation", () => {
  it("lands in the chosen project's conversation once the request is sent", async () => {
    serve(["chat-conversations:READ"]);
    renderTop();
    await userEvent.setup().click(await screen.findByRole("button", { name: "picker sends" }));
    expect(push).toHaveBeenCalledWith(STORE_ROUTES.chat.project(PROJECT_ID));
  });

  it("is not offered to a customer who cannot read the chat", async () => {
    serve([]);
    renderTop();
    // Permissions are optimistic while read: the slot goes once they say no.
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "picker sends" })).not.toBeInTheDocument(),
    );
  });

  it("keeps a project conversation's own actions, with no project to choose", async () => {
    serve(["chat-conversations:READ"]);
    renderTop(projectRow);
    expect(await screen.findByText("project actions")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "picker sends" })).not.toBeInTheDocument();
  });
});
