import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { renderWithProviders } from "@/test/render";

import { ChatListScreen } from "../components/chat-list-screen";
import { applyUserQueueEvent } from "../realtime";

import { conversationJson, messageJson } from "./fixtures";

const projectIdOf = (config: unknown) =>
  (config as { params?: { projectId?: string } } | undefined)?.params?.projectId;

const route = vi.hoisted(() => ({ pathname: "/chat" }));
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  usePathname: () => route.pathname,
}));

const PERMISSIONS = {
  roles: ["CUSTOMER"],
  permissions: ["chat-conversations:CREATE", "chat-conversations:READ"],
  dataScope: "OWN",
};
const EMPTY_PAGE = {
  items: [],
  page: 0,
  size: 20,
  totalElements: 0,
  totalPages: 0,
  hasNext: false,
  hasPrevious: false,
};

afterEach(() => {
  vi.restoreAllMocks();
  route.pathname = "/chat";
});

describe("ChatListScreen with no conversation yet (a phone shows only this list)", () => {
  it("keeps the open third conversation selected when a new reply moves its project to the top", async () => {
    route.pathname = "/chat/thread-3";
    vi.spyOn(api, "get").mockImplementation(async (url: string) => ({
      data:
        url === "/identity/me/permissions"
          ? PERMISSIONS
          : {
              ...EMPTY_PAGE,
              items: [1, 2, 3].map((n) =>
                conversationJson({
                  id: `thread-${n}`,
                  project: { id: `project-${n}`, name: `Project ${n}` },
                  lastMessageAt: `2026-12-0${4 - n}T00:00:00Z`,
                  lastSeq: 3,
                  unread: 0,
                }),
              ),
              totalElements: 3,
              totalPages: 1,
            },
    }));
    const { client } = renderWithProviders(<ChatListScreen />);
    const conversationLinks = () =>
      screen
        .getAllByRole("link")
        .filter((link) => link.getAttribute("href")?.startsWith("/chat/thread-"));
    await waitFor(() => expect(conversationLinks()).toHaveLength(3));
    const selected = conversationLinks()[2]!;
    expect(selected).toHaveAttribute("aria-current", "page");
    act(() => {
      applyUserQueueEvent(client, {
        type: "message.created",
        conversationId: "thread-3",
        data: messageJson({
          conversationId: "thread-3",
          seq: 4,
          body: "Newest project reply",
          sentAt: "2026-12-05T00:00:00Z",
        }),
      });
    });
    await waitFor(() => expect(conversationLinks()[0]).toBe(selected));
    expect(selected).toHaveAttribute("aria-current", "page");
    expect(selected).toHaveTextContent("Newest project reply");
    expect(selected).toHaveTextContent("1");
  });

  it("keeps pagination usable when all conversations on the page were merged", async () => {
    vi.spyOn(api, "get").mockImplementation(async (url: string) => ({
      data:
        url === "/identity/me/permissions"
          ? PERMISSIONS
          : {
              ...EMPTY_PAGE,
              items: [conversationJson({ status: "CLOSED", mergedIntoId: "other" })],
              totalElements: 21,
              totalPages: 2,
              hasNext: true,
            },
    }));
    const onUrlUpdate = vi.fn();
    renderWithProviders(<ChatListScreen />, { onUrlUpdate });

    expect(await screen.findByText("Chưa có cuộc trao đổi")).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Phân trang cuộc trò chuyện" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Trang trước" })).toBeDisabled();
    await userEvent.setup().click(screen.getByRole("button", { name: "Trang sau" }));
    await waitFor(() =>
      expect(onUrlUpdate).toHaveBeenCalledWith(expect.objectContaining({ queryString: "?page=2" })),
    );
  });

  it("offers a project retry even when there are no conversations", async () => {
    vi.spyOn(api, "get").mockImplementation(async (url: string) => ({
      data: url === "/identity/me/permissions" ? PERMISSIONS : EMPTY_PAGE,
    }));
    const retry = vi.fn();
    renderWithProviders(<ChatListScreen onRetryProjects={retry} />);

    expect(await screen.findByText("Lỗi dự án")).toBeVisible();
    expect(screen.queryByText("Chưa có cuộc trao đổi")).not.toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", { name: "Thử lại" }));
    expect(retry).toHaveBeenCalledOnce();
  });

  it("surfaces a failed project probe and restores the project after retry", async () => {
    let probeFails = true;
    const get = vi.spyOn(api, "get").mockImplementation(async (url, config) => {
      if (url === "/identity/me/permissions") return { data: PERMISSIONS };
      if (projectIdOf(config) && probeFails) throw new Error("Probe failed");
      return { data: EMPTY_PAGE };
    });
    renderWithProviders(<ChatListScreen projects={[{ id: "p-a", name: "Phương" }]} />);

    expect(await screen.findByText("Lỗi dự án")).toBeVisible();
    expect(screen.queryByText("Bắt đầu trao đổi")).not.toBeInTheDocument();
    probeFails = false;
    await userEvent.setup().click(screen.getByRole("button", { name: "Thử lại" }));
    expect(await screen.findByRole("link", { name: /Dự án Phương/ })).toHaveAttribute(
      "href",
      "/chat/new?kind=DESIGN_PROJECT&id=p-a",
    );
    expect(screen.queryByText("Lỗi dự án")).not.toBeInTheDocument();
    expect(get.mock.calls.filter(([, config]) => projectIdOf(config) === "p-a")).toHaveLength(2);
  });

  it("has no extra-conversation action", async () => {
    vi.spyOn(api, "get").mockImplementation(async (url: string) => ({
      data: url === "/identity/me/permissions" ? PERMISSIONS : EMPTY_PAGE,
    }));
    renderWithProviders(<ChatListScreen />);

    expect(await screen.findByText("Chưa có cuộc trao đổi")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Nhắn cho Sale" })).not.toBeInTheDocument();
  });

  it("lets a long conversation title run to two lines instead of cutting it at one (S04-5)", async () => {
    const title = "Xác nhận địa chỉ nhận hàng của đơn SO-20261124-000007 giao đợt 2";
    vi.spyOn(api, "get").mockImplementation(async (url: string) => ({
      data:
        url === "/identity/me/permissions"
          ? PERMISSIONS
          : {
              ...EMPTY_PAGE,
              items: [conversationJson({ subject: title })],
              totalElements: 1,
              totalPages: 1,
            },
    }));
    renderWithProviders(<ChatListScreen />);

    const heading = await screen.findByRole("heading", { name: title });
    expect(heading).toHaveClass("line-clamp-2");
    expect(heading).not.toHaveClass("truncate");
  });
});

describe("the business-hours note shows once (UX round 3 K11)", () => {
  const outOfHours = () =>
    vi.spyOn(api, "get").mockImplementation(async (url: string) => ({
      data:
        url === "/identity/me/permissions"
          ? PERMISSIONS
          : {
              ...EMPTY_PAGE,
              items: [conversationJson({ withinBusinessHours: false })],
              totalElements: 1,
              totalPages: 1,
            },
    }));

  it("on the inbox while no conversation is open", async () => {
    outOfHours();
    renderWithProviders(<ChatListScreen />);
    expect(await screen.findByText(/Ngoài giờ làm việc/)).toBeInTheDocument();
  });

  it("not in the list column while a conversation's own header says it", async () => {
    route.pathname = "/chat/c4a70000-0000-4000-8000-000000000001";
    outOfHours();
    renderWithProviders(<ChatListScreen />);
    await screen.findAllByRole("heading", { level: 2 });
    expect(screen.queryByText(/Ngoài giờ làm việc/)).not.toBeInTheDocument();
  });
});
