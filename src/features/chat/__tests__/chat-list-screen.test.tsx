import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { renderWithProviders } from "@/test/render";

import { ChatListScreen } from "../components/chat-list-screen";

import { conversationJson } from "./fixtures";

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
