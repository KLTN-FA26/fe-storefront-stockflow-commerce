import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { renderWithProviders } from "@/test/render";

import { ChatNewScreen } from "../components/chat-new-screen";
import { ChatNewTopicScreen } from "../components/chat-new-topic-screen";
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
const OPEN_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const TARGET = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";

const page = (items: unknown[]) => ({
  items,
  page: 0,
  size: 20,
  totalElements: items.length,
  totalPages: 1,
  hasNext: false,
  hasPrevious: false,
});

beforeEach(() => replace.mockReset());
afterEach(() => vi.restoreAllMocks());

describe("D2: 'Cuộc trò chuyện mới' opens a new general conversation with a subject", () => {
  beforeEach(() => {
    vi.spyOn(api, "get").mockImplementation(async (url: string) => ({
      data:
        url === "/identity/me/permissions"
          ? PERMISSIONS
          : page([conversationJson({ id: OPEN_A, subject: "Hỏi giá ly 16oz" })]),
    }));
  });

  it("refuses to send without a subject of at least 3 characters", async () => {
    const user = userEvent.setup();
    const post = vi.spyOn(api, "post");
    renderWithProviders(<ChatNewTopicScreen />);
    await user.type(screen.getByLabelText("Chủ đề"), "ab");
    await user.click(screen.getByRole("button", { name: "Bắt đầu trò chuyện" }));
    expect(await screen.findByText("Chủ đề cần ít nhất 3 ký tự.")).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it("sends fresh: true with the subject and the first message, then opens the thread", async () => {
    const user = userEvent.setup();
    const post = vi
      .spyOn(api, "post")
      .mockResolvedValue({ data: conversationJson({ id: "c-new", reused: false }) });
    renderWithProviders(<ChatNewTopicScreen />);
    await user.type(screen.getByLabelText("Chủ đề"), "  Ly kraft 8oz  ");
    await user.type(screen.getByLabelText(/Tin nhắn đầu tiên/), "Có mẫu kraft không ạ?");
    await user.click(screen.getByRole("button", { name: "Bắt đầu trò chuyện" }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0]?.[1]).toMatchObject({
      fresh: true,
      subject: "Ly kraft 8oz",
      text: "Có mẫu kraft không ạ?",
    });
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/chat/c-new"));
  });

  it("past the cap, lists the open conversations to continue (409 CHAT_TOO_MANY_OPEN_CONVERSATIONS)", async () => {
    const user = userEvent.setup();
    vi.spyOn(api, "post").mockRejectedValue(
      new ApiError(409, "CHAT_TOO_MANY_OPEN_CONVERSATIONS", "Đủ rồi", undefined, undefined, {
        openConversationIds: [OPEN_A, OPEN_B],
      }),
    );
    renderWithProviders(<ChatNewTopicScreen />);
    await user.type(screen.getByLabelText("Chủ đề"), "Việc thứ tư");
    await user.click(screen.getByRole("button", { name: "Bắt đầu trò chuyện" }));
    expect(await screen.findByText("Bạn đang có 2 cuộc trò chuyện chưa xong.")).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: /Hỏi giá ly 16oz/ })).toHaveAttribute(
      "href",
      `/chat/${OPEN_A}`,
    );
    expect(screen.getByRole("link", { name: /Cuộc trò chuyện 2/ })).toHaveAttribute(
      "href",
      `/chat/${OPEN_B}`,
    );
    expect(replace).not.toHaveBeenCalled();
  });
});

describe("D2: 'Chat với Sale' continuing an open general conversation says so", () => {
  it("goes to the thread with ?continued=1 when the BE reused one", async () => {
    vi.spyOn(api, "get").mockResolvedValue({ data: PERMISSIONS });
    const user = userEvent.setup();
    vi.spyOn(api, "post").mockResolvedValue({
      data: conversationJson({ id: OPEN_A, reused: true }),
    });
    renderWithProviders(<ChatNewScreen />);
    await user.click(screen.getByRole("button", { name: "Bắt đầu trò chuyện" }));
    await waitFor(() => expect(replace).toHaveBeenCalledWith(`/chat/${OPEN_A}?continued=1`));
  });

  it("the thread names the conversation it continues and offers a new one", async () => {
    vi.spyOn(api, "get").mockImplementation(async (url: string) => {
      if (url === "/identity/me/permissions") return { data: PERMISSIONS };
      if (url.endsWith("/messages")) return { data: { items: [messageJson()], lastSeq: 1 } };
      return { data: conversationJson({ subject: "Hỏi chung về mẫu ly" }) };
    });
    vi.spyOn(api, "post").mockResolvedValue({ data: { seq: 1 } });
    renderWithProviders(<ChatThreadScreen conversationId={CONVERSATION_ID} />, {
      searchParams: "?continued=1",
    });
    expect(await screen.findByText(/Đang tiếp tục cuộc trò chuyện/)).toHaveTextContent(
      "Hỏi chung về mẫu ly",
    );
    expect(screen.getByRole("link", { name: "Bắt đầu cuộc trò chuyện mới" })).toHaveAttribute(
      "href",
      "/chat/new?fresh=1",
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
    expect(await screen.findByText("Cuộc trò chuyện này đã được gộp")).toBeInTheDocument();
    expect(screen.getByText("Đã gộp vào cuộc trò chuyện khác")).toBeInTheDocument();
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
    await screen.findByText("Đang trao đổi");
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

describe("D11.6 and D12.1 in the thread header", () => {
  const open = (overrides: Record<string, unknown>) => {
    vi.spyOn(api, "get").mockImplementation(async (url: string) => {
      if (url === "/identity/me/permissions") return { data: PERMISSIONS };
      if (url.endsWith("/messages")) return { data: { items: [], lastSeq: 0 } };
      return { data: conversationJson(overrides) };
    });
    renderWithProviders(<ChatThreadScreen conversationId={CONVERSATION_ID} />);
  };

  it("links an order the conversation is about to its cancellation and return dialogs", async () => {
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
    expect(
      await screen.findByRole("link", { name: "Yêu cầu huỷ / trả hàng cho đơn này" }),
    ).toHaveAttribute("href", "/account/orders/o-1#order-help-heading");
  });

  it("says Sales owe an answer when the status alone does not", async () => {
    open({ status: "ACTIVE", waitingOn: "SALES" });
    expect(await screen.findByText("Đang chờ Sale trả lời")).toBeInTheDocument();
  });

  it("does not repeat what the status already says", async () => {
    open({ status: "WAITING_ON_INTERNAL", waitingOn: "INTERNAL" });
    expect(await screen.findAllByText("Sale đang hỏi bộ phận liên quan")).toHaveLength(1);
  });
});
