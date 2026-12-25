import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useQueryState } from "nuqs";
import { afterEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { renderWithProviders } from "@/test/render";

import { ChatHome } from "../components/chat-home";

import { conversationJson, CONVERSATION_ID, QUOTE_ID } from "./fixtures";

const replace = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, push: vi.fn() }),
  usePathname: () => "/chat",
}));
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
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  replace.mockReset();
});

function Workspace() {
  const [, setProject] = useQueryState("projectId");
  return (
    <>
      <button onClick={() => void setProject(QUOTE_ID)}>Dự án khác</button>
      <ChatHome />
    </>
  );
}

/** From 64rem up the list and a conversation lie side by side. */
const windowIs = (wide: boolean) =>
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: wide,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
const serveList = (items: unknown[]) =>
  vi.spyOn(api, "get").mockImplementation(async (url) => ({
    data:
      url === "/identity/me/permissions"
        ? permissions
        : { ...page("thread-first", CONVERSATION_ID), items, totalElements: items.length },
  }));

describe("/chat itself", () => {
  const older = conversationJson({ id: "older", lastMessageAt: "2026-12-01T03:00:00Z" });
  const newer = conversationJson({ id: "newer", lastMessageAt: "2026-12-05T03:00:00Z" });

  it("beside the list opens the conversation spoken in last, in place of its own address", async () => {
    windowIs(true);
    serveList([older, newer]);
    renderWithProviders(<ChatHome />, { searchParams: "?page=2" });
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/chat/newer?page=2"));
    expect(screen.queryByRole("heading", { name: "Quý khách muốn in gì?" })).toBeNull();
  });

  it("on a phone leaves the customer at the list", async () => {
    windowIs(false);
    const get = serveList([older, newer]);
    renderWithProviders(<ChatHome />);
    await waitFor(() => expect(get.mock.calls.length).toBeGreaterThan(1));
    await act(async () => {});
    expect(replace).not.toHaveBeenCalled();
  });

  it("without any conversation begins one at once", async () => {
    windowIs(true);
    serveList([]);
    renderWithProviders(<ChatHome />);
    expect(
      await screen.findByRole("heading", { level: 1, name: "Quý khách muốn in gì?" }),
    ).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });
});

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

  it("opens a project nobody wrote about yet, never a conversation of another one", async () => {
    vi.spyOn(api, "get").mockImplementation(async (url) => ({
      data: url === "/identity/me/permissions" ? permissions : page("wrong-thread", QUOTE_ID),
    }));
    renderWithProviders(<ChatHome projects={[{ id: CONVERSATION_ID, name: "Bộ ly mùa hè" }]} />, {
      searchParams: `?projectId=${CONVERSATION_ID}`,
    });
    expect(
      await screen.findByRole("heading", { level: 1, name: "Bộ ly mùa hè" }),
    ).toBeInTheDocument();
    expect(screen.queryByText("wrong-thread")).not.toBeInTheDocument();
  });

  it("says when the project's conversation could not be read, and reads it again", async () => {
    let fails = true;
    vi.spyOn(api, "get").mockImplementation(async (url) => {
      if (url === "/identity/me/permissions") return { data: permissions };
      if (fails) throw new Error("offline");
      return { data: page("thread-first", CONVERSATION_ID) };
    });
    renderWithProviders(<ChatHome />, { searchParams: `?projectId=${CONVERSATION_ID}` });
    expect(await screen.findByText("Chưa mở được cuộc trò chuyện của dự án")).toBeInTheDocument();
    fails = false;
    await userEvent.setup().click(screen.getByRole("button", { name: "Thử lại" }));
    expect(await screen.findByText("thread-first")).toBeInTheDocument();
  });
});
