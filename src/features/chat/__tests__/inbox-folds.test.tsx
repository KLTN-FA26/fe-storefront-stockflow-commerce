import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { AxiosRequestConfig } from "axios";
import { afterEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { renderWithProviders } from "@/test/render";

import { ChatListScreen } from "../components/chat-list-screen";
import { ThreadComposeArea } from "../components/thread-compose-area";

import { conversationJson, messageJson } from "./fixtures";

import type { ComponentProps } from "react";

// Owner review 2026-12-04 of the customer chat: the talks that go on first, the ended ones folded, no merged
// conversation, short notes, and nothing named twice.

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/chat",
}));
vi.mock("../components/thread-composer", () => ({ ThreadComposer: () => <p>composer</p> }));

afterEach(() => vi.restoreAllMocks());

function serve(items: unknown[]) {
  return vi
    .spyOn(api, "get")
    .mockImplementation(async (url: string, config?: AxiosRequestConfig) => {
      if (url === "/identity/me/permissions") {
        return {
          data: {
            roles: ["CUSTOMER"],
            permissions: ["chat-conversations:READ", "chat-conversations:CREATE"],
            dataScope: "OWN",
          },
        };
      }
      const params = (config?.params ?? {}) as Record<string, unknown>;
      const rows = typeof params.projectId === "string" ? [] : items;
      return {
        data: {
          items: rows,
          page: 0,
          size: 20,
          totalElements: rows.length,
          totalPages: 1,
          hasNext: false,
          hasPrevious: false,
        },
      };
    });
}

const general = (id: string, status: string, extra: Record<string, unknown> = {}) =>
  conversationJson({ id, status, general: true, project: null, subject: null, ...extra });
const hrefs = (scope: HTMLElement) =>
  within(scope)
    .getAllByRole("link")
    .map((link) => link.getAttribute("href"));

const goingOn = () => screen.findByRole("list", { name: "Đang trao đổi" });
/** The rows of the list, without the one that begins a conversation. */
const rows = () => hrefs(document.body).filter((href) => href !== "/chat/new");

describe("the talks that go on, the ended ones folded at the end", () => {
  it("lists what is still talked about and folds the rest under Đã kết thúc (n)", async () => {
    serve([general("g1", "CLOSED"), general("g2", "ACTIVE"), general("g3", "RESOLVED")]);
    renderWithProviders(<ChatListScreen />);
    expect(hrefs(await goingOn())).toEqual(["/chat/g2"]);
    const fold = screen.getByRole("button", { name: "Đã kết thúc (2)" });
    expect(fold).toHaveAttribute("aria-expanded", "false");
    await userEvent.setup().click(fold);
    expect(fold).toHaveAttribute("aria-expanded", "true");
    expect(rows()).toEqual(["/chat/g2", "/chat/g1", "/chat/g3"]);
  });

  it("says how many messages wait unread inside the fold, until it is opened", async () => {
    serve([
      general("g1", "CLOSED", { unread: 11 }),
      general("g2", "ACTIVE", { unread: 2 }),
      general("g3", "RESOLVED", { unread: 3 }),
    ]);
    renderWithProviders(<ChatListScreen />);
    await goingOn();
    const fold = screen.getByRole("button", { name: /^Đã kết thúc \(2\)/ });
    expect(within(fold).getByLabelText("14 tin nhắn chưa đọc")).toHaveTextContent("14");
    await userEvent.setup().click(fold);
    expect(within(fold).queryByLabelText(/chưa đọc/)).toBeNull();
  });

  it("is open by itself when every conversation has ended", async () => {
    serve([general("g1", "RESOLVED"), general("g2", "CLOSED")]);
    renderWithProviders(<ChatListScreen />);
    expect(await screen.findByRole("button", { name: "Đã kết thúc (2)" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    expect(rows()).toEqual(["/chat/g1", "/chat/g2"]);
  });

  it("has no fold while nothing has ended", async () => {
    serve([general("g1", "ACTIVE")]);
    renderWithProviders(<ChatListScreen />);
    await goingOn();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});

describe("a merged conversation is never listed (C1/D129)", () => {
  it("leaves it out of the list, its folds and its count", async () => {
    serve([
      general("merged", "CLOSED", { mergedIntoId: "g1" }),
      general("g1", "ACTIVE"),
      conversationJson({
        id: "pm",
        status: "CLOSED",
        mergedIntoId: "pa",
        project: { id: "p-a", name: "PhuongHung" },
      }),
      conversationJson({ id: "pa", project: { id: "p-a", name: "PhuongHung" } }),
    ]);
    renderWithProviders(<ChatListScreen />);
    await goingOn();
    expect(rows()).toEqual(["/chat/g1", "/chat/pa"]);
    expect(screen.queryByRole("button", { name: /^Đã kết thúc/ })).not.toBeInTheDocument();
    expect(screen.queryByText("Đã gộp vào cuộc trò chuyện khác")).not.toBeInTheDocument();
  });
});

describe("a row says what it is about once", () => {
  it("by the project's name, with the last thing said under it, never a document's code", async () => {
    const project = { id: "p-a", name: "PhuongHung" };
    serve([
      conversationJson({
        id: "pa1",
        project,
        latestStatus: {
          cardKind: "CONTRACT",
          status: "SENT",
          number: "HD-7",
          messageId: "m-9",
          seq: 9,
          sentAt: "2026-12-03T03:00:00Z",
        },
      }),
      conversationJson({
        id: "pa2",
        status: "CLOSED",
        project,
        lastMessage: messageJson({ body: "Cảm ơn anh chị đã đặt hàng" }),
        lastMessageAt: "2026-12-01T03:00:00Z",
      }),
    ]);
    renderWithProviders(<ChatListScreen />);
    const open = within(await goingOn()).getByRole("link");
    expect(within(open).getAllByText("PhuongHung")).toHaveLength(1);
    expect(open).not.toHaveTextContent("HD-7");
    await userEvent.setup().click(screen.getByRole("button", { name: "Đã kết thúc (1)" }));
    const ended = screen
      .getAllByRole("link")
      .find((link) => link.getAttribute("href") === "/chat/pa2")!;
    expect(within(ended).getAllByText("PhuongHung")).toHaveLength(1);
    expect(within(ended).getAllByText("Cảm ơn anh chị đã đặt hàng")).toHaveLength(1);
  });
});

describe("short notes", () => {
  it("the list promises nothing in business hours", async () => {
    serve([general("g1", "ACTIVE", { withinBusinessHours: true })]);
    renderWithProviders(<ChatListScreen />);
    await goingOn();
    expect(screen.queryByText(/ít phút|Dự kiến trả lời/)).not.toBeInTheDocument();
  });

  const foot = (props: Partial<ComponentProps<typeof ThreadComposeArea>>) =>
    renderWithProviders(
      <ThreadComposeArea
        conversationId="c-1"
        merged={null}
        canUpdate
        writable
        conversation={{ status: "ACTIVE" }}
        attach={null}
        onReopened={vi.fn()}
        onSignedCopyDone={vi.fn()}
        sender={{ send: vi.fn() }}
        files={{ problem: null, add: vi.fn(), remove: vi.fn(), clear: vi.fn() }}
        picker={{ current: null }}
        dealContext={{
          replyTo: null,
          onCancelReply: vi.fn(),
          tag: null,
          onRemoveTag: vi.fn(),
          send: {},
          onSent: vi.fn(),
          onRefused: vi.fn(),
        }}
        {...props}
      />,
    );

  it("a resolved conversation the customer may still write in says so once, over the composer", () => {
    foot({ conversation: { status: "RESOLVED" } });
    expect(
      screen.getByText("Cuộc trò chuyện đã giải quyết. Nhắn thêm một tin là mở lại."),
    ).toBeInTheDocument();
    expect(screen.getByText("composer")).toBeInTheDocument();
  });

  it("one that was closed for want of an answer says why, and how to go on", () => {
    foot({ conversation: { status: "AUTO_CLOSED" }, writable: false });
    expect(screen.getByRole("status")).toHaveTextContent(/đã đóng vì chưa nhận được trả lời/);
    expect(screen.getByRole("button", { name: "Mở lại cuộc trò chuyện" })).toBeEnabled();
    expect(screen.queryByText("composer")).not.toBeInTheDocument();
  });

  it("an account that may only read is told so, with how the conversation ended", () => {
    foot({ canUpdate: false, writable: false, conversation: { status: "RESOLVED" } });
    expect(screen.getByRole("status")).toHaveTextContent(/chỉ xem được cuộc trò chuyện/);
    expect(screen.getByRole("status")).toHaveTextContent("Đã giải quyết");
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("a merged conversation leads to the one it went into", () => {
    foot({ merged: "c-2", writable: false });
    expect(screen.getByRole("link", { name: "Đi tới cuộc trò chuyện" })).toHaveAttribute(
      "href",
      "/chat/c-2",
    );
    expect(screen.queryByText("composer")).not.toBeInTheDocument();
  });
});
