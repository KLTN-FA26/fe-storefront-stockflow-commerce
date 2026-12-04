import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useQueryState } from "nuqs";
import { afterEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { renderWithProviders } from "@/test/render";

import { ChatHome } from "../components/chat-home";

import { conversationJson, CONVERSATION_ID, QUOTE_ID } from "./fixtures";

vi.mock("../components/chat-thread-screen", () => ({
  ChatThreadScreen: ({ conversationId }: { conversationId: string }) => <p>{conversationId}</p>,
}));

const permissions = {
  roles: ["CUSTOMER"],
  permissions: ["chat-conversations:READ"],
  dataScope: "OWN",
};
const page = (id: string, projectId: string) => ({
  items: [conversationJson({ id, project: { id: projectId, name: projectId } })],
  page: 0,
  size: 20,
  totalElements: 1,
  totalPages: 1,
  hasNext: false,
  hasPrevious: false,
});
afterEach(() => vi.restoreAllMocks());

function Workspace() {
  const [, setProject] = useQueryState("projectId");
  return (
    <>
      <button onClick={() => void setProject(QUOTE_ID)}>Dự án khác</button>
      <ChatHome />
    </>
  );
}

describe("project chat navigation", () => {
  it("does not keep the previous project's writable thread while the next selection loads", async () => {
    let resolveNext: ((value: { data: ReturnType<typeof page> }) => void) | undefined;
    const pending = new Promise<{ data: ReturnType<typeof page> }>((resolve) => {
      resolveNext = resolve;
    });
    vi.spyOn(api, "get").mockImplementation(async (url, config) => {
      if (url === "/identity/me/permissions") return { data: permissions };
      const params = config?.params;
      const selectedNext =
        params !== null &&
        typeof params === "object" &&
        "projectId" in params &&
        params.projectId === QUOTE_ID;
      return selectedNext ? pending : { data: page("thread-first", CONVERSATION_ID) };
    });
    renderWithProviders(<Workspace />, { searchParams: `?projectId=${CONVERSATION_ID}` });
    expect(await screen.findByText("thread-first")).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", { name: "Dự án khác" }));
    expect(screen.queryByText("thread-first")).not.toBeInTheDocument();
    resolveNext?.({ data: page("thread-next", QUOTE_ID) });
    expect(await screen.findByText("thread-next")).toBeInTheDocument();
  });

  it("never renders a conversation from a different project than the URL", async () => {
    vi.spyOn(api, "get").mockImplementation(async (url) => ({
      data: url === "/identity/me/permissions" ? permissions : page("wrong-thread", QUOTE_ID),
    }));
    renderWithProviders(<ChatHome />, { searchParams: `?projectId=${CONVERSATION_ID}` });
    expect(await screen.findByText("Chưa có cuộc trao đổi")).toBeInTheDocument();
    expect(screen.queryByText("wrong-thread")).not.toBeInTheDocument();
  });
});
