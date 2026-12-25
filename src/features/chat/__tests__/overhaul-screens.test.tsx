import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { STORE_ROUTES } from "@/constants";
import { api } from "@/lib/api/client";
import { renderWithProviders } from "@/test/render";

import { ChatNewScreen } from "../components/chat-new-screen";
import { ChatThreadScreen } from "../components/chat-thread-screen";

import { CONVERSATION_ID, conversationJson, messageJson } from "./fixtures";

const replace = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, push: vi.fn() }),
  usePathname: () => "/chat",
}));

const PERMISSIONS = {
  roles: ["CUSTOMER"],
  permissions: [
    "chat-conversations:CREATE",
    "chat-conversations:READ",
    "chat-conversations:UPDATE",
  ],
  dataScope: "OWN",
};
const OPEN_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const TARGET = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";

beforeEach(() => replace.mockReset());
afterEach(() => vi.restoreAllMocks());

describe("Legacy fresh links", () => {
  it("reuses general chat without offering a subject or another conversation", async () => {
    vi.spyOn(api, "get").mockResolvedValue({ data: PERMISSIONS });
    const post = vi
      .spyOn(api, "post")
      .mockResolvedValue({ data: conversationJson({ id: OPEN_A, reused: true }) });
    const user = userEvent.setup();
    renderWithProviders(<ChatNewScreen open="now" />);
    await user.click(await screen.findByRole("button", { name: "Mở cuộc trò chuyện" }));
    await waitFor(() => expect(post).toHaveBeenCalledWith("/chat/me/conversations", {}));
    expect(screen.queryByLabelText("Chủ đề")).not.toBeInTheDocument();
  });
});

describe("D2: 'Chat tư vấn' continuing an open general conversation says so", () => {
  it("goes to the thread with ?continued=1 when the BE reused one", async () => {
    vi.spyOn(api, "get").mockResolvedValue({ data: PERMISSIONS });
    const user = userEvent.setup();
    vi.spyOn(api, "post").mockResolvedValue({
      data: conversationJson({ id: OPEN_A, reused: true }),
    });
    renderWithProviders(<ChatNewScreen />);
    await user.click(screen.getByRole("button", { name: "Mở cuộc trò chuyện" }));
    await waitFor(() => expect(replace).toHaveBeenCalledWith(`/chat/${OPEN_A}?continued=1`));
  });

  it("the talk names the conversation it goes on with, once, until it is put away", async () => {
    vi.spyOn(api, "get").mockImplementation(async (url: string) => {
      if (url === "/identity/me/permissions") return { data: PERMISSIONS };
      if (url.endsWith("/messages")) return { data: { items: [messageJson()], lastSeq: 1 } };
      return {
        data: conversationJson({
          subject: "Hỏi chung về mẫu ly",
          resolvedAt: "2026-11-20T02:00:00Z",
        }),
      };
    });
    const user = userEvent.setup();
    vi.spyOn(api, "post").mockResolvedValue({ data: { seq: 1 } });
    renderWithProviders(<ChatThreadScreen conversationId={CONVERSATION_ID} />, {
      searchParams: "?continued=1",
    });
    expect(
      await screen.findByText(/Quý khách đang nhắn tiếp trong cuộc trò chuyện/),
    ).toHaveTextContent("Hỏi chung về mẫu ly");
    await user.click(screen.getByRole("button", { name: "Đóng thông báo" }));
    await waitFor(() =>
      expect(screen.queryByText(/Quý khách đang nhắn tiếp/)).not.toBeInTheDocument(),
    );
  });
});

describe("D7: a merged conversation", () => {
  it("shows the banner instead of the composer and leads to the conversation it went into", async () => {
    vi.spyOn(api, "get").mockImplementation(async (url: string) => {
      if (url === "/identity/me/permissions") return { data: PERMISSIONS };
      if (url.endsWith("/messages")) return { data: { items: [messageJson()], lastSeq: 1 } };
      return { data: conversationJson({ status: "CLOSED", mergedIntoId: TARGET }) };
    });
    vi.spyOn(api, "post").mockResolvedValue({ data: { seq: 1 } });
    renderWithProviders(<ChatThreadScreen conversationId={CONVERSATION_ID} />);
    // Said once, where the customer would have written.
    expect(
      await screen.findByText("Quý khách nhắn tiếp ở cuộc trò chuyện đã gộp"),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Đi tới cuộc trò chuyện/ })).toHaveAttribute(
      "href",
      `/chat/${TARGET}`,
    );
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Mở lại/ })).not.toBeInTheDocument();
    // Opened already merged: the customer stays to read it.
    expect(replace).not.toHaveBeenCalled();
  });

  it("moves the customer to the target when it is merged while open", async () => {
    let merged = false;
    vi.spyOn(api, "get").mockImplementation(async (url: string) => {
      if (url === "/identity/me/permissions") return { data: PERMISSIONS };
      if (url.endsWith("/messages")) return { data: { items: [messageJson()], lastSeq: 1 } };
      return {
        data: merged
          ? conversationJson({ status: "CLOSED", mergedIntoId: TARGET })
          : conversationJson(),
      };
    });
    vi.spyOn(api, "post").mockResolvedValue({ data: { seq: 1 } });
    const { client } = renderWithProviders(<ChatThreadScreen conversationId={CONVERSATION_ID} />);
    await screen.findByRole("textbox", { name: "Nội dung tin nhắn" });
    merged = true;
    await client.invalidateQueries();
    await waitFor(() => expect(replace).toHaveBeenCalledWith(`/chat/${TARGET}`));
  });

  it("the target shows the merged conversation's messages on demand", async () => {
    const user = userEvent.setup();
    vi.spyOn(api, "get").mockImplementation(async (url: string) => {
      if (url === "/identity/me/permissions") return { data: PERMISSIONS };
      if (url.includes("/src-1/messages")) {
        return { data: { items: [messageJson({ body: "Giá ly 16oz kraft?" })], lastSeq: 1 } };
      }
      if (url.endsWith("/messages")) return { data: { items: [messageJson()], lastSeq: 1 } };
      return {
        data: conversationJson({
          mergedFrom: [{ id: "src-1", subject: "Giá ly 16oz kraft", lastSeq: 1 }],
        }),
      };
    });
    vi.spyOn(api, "post").mockResolvedValue({ data: { seq: 1 } });
    renderWithProviders(<ChatThreadScreen conversationId={CONVERSATION_ID} />);
    const toggle = await screen.findByRole("button", {
      name: /Tin nhắn của cuộc trò chuyện đã gộp/,
    });
    expect(screen.queryByText("Giá ly 16oz kraft?")).not.toBeInTheDocument();
    await user.click(toggle);
    expect(await screen.findByText("Giá ly 16oz kraft?")).toBeInTheDocument();
  });
});

describe("D11.6 and D12.1 around the talk", () => {
  const open = (overrides: Record<string, unknown>) => {
    vi.spyOn(api, "get").mockImplementation(async (url: string) => {
      if (url === "/identity/me/permissions") return { data: PERMISSIONS };
      if (url.endsWith("/messages")) return { data: { items: [], lastSeq: 0 } };
      return { data: conversationJson(overrides) };
    });
    renderWithProviders(<ChatThreadScreen conversationId={CONVERSATION_ID} />);
  };

  it("links a delivered order the conversation is about to its return form", async () => {
    open({
      contexts: [
        {
          id: "x1",
          kind: "ORDER",
          refId: "o-1",
          primary: true,
          label: "SO-1",
          status: "DELIVERED",
        },
      ],
    });
    expect(await screen.findByRole("link", { name: "Yêu cầu trả hàng" })).toHaveAttribute(
      "href",
      STORE_ROUTES.account.orders.newReturn("o-1"),
    );
  });

  it("says that we owe an answer when the status alone does not", async () => {
    open({ status: "ACTIVE", waitingOn: "SALES" });
    expect(await screen.findByText("Chờ chúng tôi trả lời")).toBeInTheDocument();
  });

  it("says once that we are asking our colleagues", async () => {
    open({ status: "WAITING_ON_INTERNAL", waitingOn: "INTERNAL" });
    await screen.findByRole("heading", { level: 1 });
    expect(screen.getAllByText("Đang hỏi thêm để trả lời Quý khách")).toHaveLength(1);
  });
});
