import { act, screen, waitFor, within } from "@testing-library/react";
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
    // It is being read beside the list: nothing to count.
    expect(within(selected).queryByLabelText(/chưa đọc/)).not.toBeInTheDocument();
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

    expect(
      await screen.findByRole("navigation", { name: "Phân trang cuộc trò chuyện" }),
    ).toBeVisible();
    expect(screen.queryByRole("list", { name: "Đang trao đổi" })).not.toBeInTheDocument();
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

    expect(await screen.findByText("Chưa tải được danh sách dự án.")).toBeVisible();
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

    expect(await screen.findByText("Chưa tải được danh sách dự án.")).toBeVisible();
    expect(screen.queryByText("Bắt đầu trao đổi")).not.toBeInTheDocument();
    probeFails = false;
    await userEvent.setup().click(screen.getByRole("button", { name: "Thử lại" }));
    // Nothing else is listed: the fold of such projects is open by itself.
    expect(await screen.findByRole("link", { name: /^Phương/ })).toHaveAttribute(
      "href",
      "/chat/new?kind=DESIGN_PROJECT&id=p-a",
    );
    expect(screen.queryByText("Chưa tải được danh sách dự án.")).not.toBeInTheDocument();
    expect(get.mock.calls.filter(([, config]) => projectIdOf(config) === "p-a")).toHaveLength(2);
  });

  it("offers one new conversation, and only to who may write", async () => {
    let permissions: typeof PERMISSIONS = PERMISSIONS;
    vi.spyOn(api, "get").mockImplementation(async (url: string) => ({
      data: url === "/identity/me/permissions" ? permissions : EMPTY_PAGE,
    }));
    const { unmount } = renderWithProviders(<ChatListScreen />);
    expect(await screen.findByRole("link", { name: "Cuộc trò chuyện mới" })).toHaveAttribute(
      "href",
      "/chat/new",
    );
    unmount();

    permissions = { ...PERMISSIONS, permissions: ["chat-conversations:READ"] };
    renderWithProviders(<ChatListScreen />);
    await waitFor(() =>
      expect(screen.queryByRole("link", { name: "Cuộc trò chuyện mới" })).not.toBeInTheDocument(),
    );
  });

  it("names a row by what it is about, not by a subject made of document numbers (S04-5)", async () => {
    const subject = "Đơn SO-20261124-000007";
    vi.spyOn(api, "get").mockImplementation(async (url: string) => ({
      data:
        url === "/identity/me/permissions"
          ? PERMISSIONS
          : {
              ...EMPTY_PAGE,
              items: [conversationJson({ subject, project: { id: "p-1", name: "Bộ ly mùa hè" } })],
              totalElements: 1,
              totalPages: 1,
            },
    }));
    renderWithProviders(<ChatListScreen />);

    const list = await screen.findByRole("list", { name: "Đang trao đổi" });
    expect(within(list).getByRole("link")).toHaveTextContent(/^Bộ ly mùa hè/);
    expect(list).not.toHaveTextContent(subject);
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
    // The conversation has the page's title then.
    expect(screen.getByRole("heading", { level: 2, name: "Chat tư vấn" })).toBeInTheDocument();
    await screen.findByRole("list", { name: "Đang trao đổi" });
    expect(screen.queryByText(/Ngoài giờ làm việc/)).not.toBeInTheDocument();
  });
});

describe("looking a talk up in a long list", () => {
  const CUPS = "0a000000-0000-4000-8000-000000000001";
  const BAGS = "0a000000-0000-4000-8000-000000000002";
  const about = (id: string, fields: Record<string, unknown> = {}) =>
    conversationJson({ id, subject: `Trao đổi ${id}`, ...fields });
  const delivered = (refId: string) => [
    { id: "x", kind: "ORDER", refId, label: "SO-1", status: "DELIVERED" },
  ];

  function serve(count: number) {
    const others = Array.from({ length: count - 2 }, (_, index) => about(`c-${index}`));
    const items = [
      ...others,
      about("cups", { status: "RESOLVED", contexts: delivered(CUPS) }),
      about("bags", {
        project: { id: "p-1", name: "Bộ quà Trung thu" },
        contexts: delivered(BAGS),
      }),
    ];
    const goods: Record<string, string> = { [CUPS]: "Ly đỏ lễ hội", [BAGS]: "Túi kraft đỏ" };
    vi.spyOn(api, "get").mockImplementation(async (url: string) => {
      if (url === "/identity/me/permissions") return { data: PERMISSIONS };
      const designName = goods[url.replace("/orders/me/", "")];
      // What the goods are printed on is no name of theirs.
      if (designName) return { data: { lines: [{ designName, productName: "Hàng trắng" }] } };
      return { data: { ...EMPTY_PAGE, items, totalElements: count, totalPages: 1 } };
    });
  }
  const hrefs = () =>
    screen
      .getAllByRole("link")
      .map((link) => link.getAttribute("href"))
      .filter((href) => href !== "/chat/new");

  it("offers no search over a list one takes in at a glance", async () => {
    serve(4);
    renderWithProviders(<ChatListScreen />);
    await screen.findByRole("list", { name: "Đang trao đổi" });
    expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
  });

  it("finds one by its goods or by the project it is called by, an ended one too", async () => {
    serve(12);
    const user = userEvent.setup();
    renderWithProviders(<ChatListScreen />);
    const search = await screen.findByRole("searchbox", { name: "Tìm cuộc trò chuyện" });
    await user.type(search, "ly do");
    await waitFor(() => expect(hrefs()).toEqual(["/chat/cups"]));
    await user.clear(search);
    await user.type(search, "trung thu");
    await waitFor(() => expect(hrefs()).toEqual(["/chat/bags"]));
    await user.clear(search);
    // Its goods are its picture; the talk goes by the project's name.
    await user.type(search, "tui kraft");
    await waitFor(() => expect(hrefs()).toEqual(["/chat/bags"]));
    await user.type(search, " trang");
    expect(await screen.findByText("Không có cuộc trò chuyện nào khớp.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Xóa từ khóa" }));
    expect(hrefs().length).toBeGreaterThan(9);
  });
});

describe("projects nobody wrote about yet", () => {
  it("lie folded, and unfold for the one whose first message is on screen", async () => {
    vi.spyOn(api, "get").mockImplementation(async (url: string, config?: unknown) => ({
      data:
        url === "/identity/me/permissions"
          ? PERMISSIONS
          : projectIdOf(config)
            ? EMPTY_PAGE
            : { ...EMPTY_PAGE, items: [conversationJson()], totalElements: 1, totalPages: 1 },
    }));
    const projects = [{ id: "p-9", name: "Ly giấy Tết 2027" }];
    const { unmount } = renderWithProviders(<ChatListScreen projects={projects} />);
    expect(await screen.findByRole("button", { name: "Dự án chưa trao đổi (1)" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    unmount();

    route.pathname = "/chat/new";
    renderWithProviders(<ChatListScreen projects={projects} />, {
      searchParams: "?kind=DESIGN_PROJECT&id=p-9",
    });
    expect(await screen.findByRole("link", { name: /Ly giấy Tết 2027/ })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });
});
