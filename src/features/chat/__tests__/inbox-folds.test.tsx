import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { AxiosRequestConfig } from "axios";
import { afterEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { renderWithProviders } from "@/test/render";

import { ChatListScreen } from "../components/chat-list-screen";
import { ThreadComposeArea } from "../components/thread-compose-area";

import { conversationJson, messageJson } from "./fixtures";

// Owner review 2026-12-04 of the customer chat: one row per scope with the older ones folded, no merged
// conversation, short notes, and project rows named by their document instead of the project again.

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

describe("Trao đổi chung shows one row, the older ones folded", () => {
  it("shows the newest open one first and folds the rest under Cũ (n)", async () => {
    serve([general("g1", "CLOSED"), general("g2", "ACTIVE"), general("g3", "RESOLVED")]);
    renderWithProviders(<ChatListScreen />);
    const scope = await screen.findByRole("list", { name: "Trao đổi chung" });
    expect(hrefs(scope)).toEqual(["/chat/g2"]);
    const fold = within(scope).getByRole("button", { name: "Cũ (2)" });
    expect(fold).toHaveAttribute("aria-expanded", "false");
    await userEvent.setup().click(fold);
    expect(fold).toHaveAttribute("aria-expanded", "true");
    expect(hrefs(scope)).toEqual(["/chat/g2", "/chat/g1", "/chat/g3"]);
  });

  it("says how many messages wait unread inside the fold, until it is opened", async () => {
    serve([
      general("g1", "CLOSED", { unread: 11 }),
      general("g2", "ACTIVE", { unread: 2 }),
      general("g3", "RESOLVED", { unread: 3 }),
    ]);
    renderWithProviders(<ChatListScreen />);
    const scope = await screen.findByRole("list", { name: "Trao đổi chung" });
    const fold = within(scope).getByRole("button", { name: /^Cũ \(2\)/ });
    expect(within(fold).getByLabelText("14 tin chưa đọc")).toHaveTextContent("14");
    await userEvent.setup().click(fold);
    expect(within(fold).queryByLabelText(/tin chưa đọc/)).toBeNull();
  });

  it("shows the newest when none is open", async () => {
    serve([general("g1", "RESOLVED"), general("g2", "CLOSED")]);
    renderWithProviders(<ChatListScreen />);
    const scope = await screen.findByRole("list", { name: "Trao đổi chung" });
    expect(hrefs(scope)).toEqual(["/chat/g1"]);
    expect(within(scope).getByRole("button", { name: "Cũ (1)" })).toBeInTheDocument();
  });

  it("has no fold for a single conversation", async () => {
    serve([general("g1", "ACTIVE")]);
    renderWithProviders(<ChatListScreen />);
    const scope = await screen.findByRole("list", { name: "Trao đổi chung" });
    expect(within(scope).queryByRole("button")).not.toBeInTheDocument();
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
    await screen.findByRole("list", { name: "Trao đổi chung" });
    const links = screen.getAllByRole("link").map((link) => link.getAttribute("href"));
    expect(links).not.toContain("/chat/merged");
    expect(links).not.toContain("/chat/pm");
    expect(screen.queryByRole("button", { name: /^Cũ/ })).not.toBeInTheDocument();
    expect(screen.queryByText("Đã gộp vào cuộc trò chuyện khác")).not.toBeInTheDocument();
  });
});

describe("a project's rows never repeat the project's name", () => {
  it("names a row by its newest document, else by its last message", async () => {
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
    const scope = await screen.findByRole("region", { name: "Dự án PhuongHung" });
    expect(within(scope).getByRole("heading", { name: "Hợp đồng HD-7" })).toBeInTheDocument();
    await userEvent.setup().click(within(scope).getByRole("button", { name: "Cũ (1)" }));
    expect(
      within(scope).getByRole("heading", { name: "Cảm ơn anh chị đã đặt hàng" }),
    ).toBeInTheDocument();
    expect(within(scope).getAllByText("Cảm ơn anh chị đã đặt hàng")).toHaveLength(1);
    expect(within(scope).getAllByText(/PhuongHung/)).toHaveLength(1);
  });
});

describe("short notes", () => {
  it("the list promises nothing in business hours", async () => {
    serve([general("g1", "ACTIVE", { withinBusinessHours: true })]);
    renderWithProviders(<ChatListScreen />);
    await screen.findByRole("list", { name: "Trao đổi chung" });
    expect(screen.queryByText(/ít phút/)).not.toBeInTheDocument();
  });

  it("a resolved conversation the customer may still write in says only Đã giải quyết", () => {
    render(
      <ThreadComposeArea
        conversationId="c-1"
        merged={null}
        canUpdate
        writable
        conversation={{ status: "RESOLVED" }}
        attach={null}
        onEnded={() => {}}
        onReopened={() => {}}
        onSignedCopyDone={() => {}}
      />,
    );
    expect(screen.getByText("Đã giải quyết")).toBeInTheDocument();
    expect(screen.queryByText(/Nhắn tiếp để mở lại/)).not.toBeInTheDocument();
  });
});
