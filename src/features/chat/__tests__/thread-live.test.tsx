import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import userEvent from "@testing-library/user-event";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { RealtimeConnection, RealtimeProvider } from "@/lib/realtime";
import type { RealtimeSocketHandlers } from "@/lib/realtime/stomp-connection";
import { signIn, signOut } from "@/test/render";

import { ChatHeaderLink, ChatUnreadBadge } from "../components/chat-entry";
import { ChatThreadScreen } from "../components/chat-thread-screen";
import { CHAT_POLL, chatKeys } from "../queries";
import { chatTopics } from "../realtime";
import { chatMessageDtoSchema } from "../schemas";
import { upsertMessages, type MessagePages } from "../selectors";
import { CONVERSATION_ID, cardMessageJson, conversationJson, messageJson } from "./fixtures";

// The thread follows a merge with the router (D7, `useFollowMerge`).
const replace = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, push: vi.fn() }),
  usePathname: () => "/chat",
}));

const PERMISSIONS = {
  roles: ["CUSTOMER"],
  permissions: ["chat-conversations:READ", "chat-conversations:UPDATE"],
  dataScope: "OWN",
};
const ORDER_ID = "88888888-8888-4888-8888-888888888888";
const CONTRACT_ID = "66666666-6666-4666-8666-666666666666";

/** A connection whose socket the test drives: `connect()` plays the BE accepting CONNECT. */
function fakeRealtime() {
  const handlers: RealtimeSocketHandlers[] = [];
  const deliver = new Map<string, (body: string) => void>();
  const connection = new RealtimeConnection({
    url: "ws://test/ws",
    getToken: () => "token",
    socketFactory: (_url, _token, h) => {
      handlers.push(h);
      return {
        activate: () => undefined,
        deactivate: async () => undefined,
        subscribe: (destination, onBody) => {
          deliver.set(destination, onBody);
          return { unsubscribe: () => deliver.delete(destination) };
        },
      };
    },
  });
  return {
    connection,
    connect: () => act(() => handlers.at(-1)?.onConnect()),
    push: (destination: string, payload: unknown) =>
      act(() => deliver.get(destination)?.(JSON.stringify(payload))),
    subscribed: () => [...deliver.keys()],
  };
}

function renderLive(ui: ReactNode, connection: RealtimeConnection | null = null) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <RealtimeProvider enabled connection={connection}>
        <NuqsTestingAdapter>{ui}</NuqsTestingAdapter>
      </RealtimeProvider>
    </QueryClientProvider>,
  );
  return client;
}

function mockBackend(
  overrides: { conversation?: Record<string, unknown>; items?: unknown[] } = {},
) {
  const items = overrides.items ?? [messageJson({ id: "m-1", seq: 1, body: "Xin chào" })];
  return vi.spyOn(api, "get").mockImplementation(async (url: string) => {
    if (url === "/identity/me/permissions") return { data: PERMISSIONS };
    if (url.endsWith("/unread-count")) return { data: { conversations: 1, messages: 2 } };
    if (url.endsWith("/messages")) return { data: { items, lastSeq: 1 } };
    return { data: conversationJson(overrides.conversation ?? {}) };
  });
}

const observerOptions = (client: QueryClient, queryKey: readonly unknown[]) =>
  client.getQueryCache().find({ queryKey, exact: true })?.observers[0]?.options;

beforeEach(() => {
  signIn();
  vi.spyOn(api, "post").mockResolvedValue({ data: { conversationId: CONVERSATION_ID, seq: 1 } });
});
afterEach(() => {
  vi.restoreAllMocks();
  signOut();
});

describe("A.2 polling without a socket", () => {
  it("SF-UX-6: the message pages never poll; one catch-up every 5 s, none in a background tab", async () => {
    mockBackend();
    const client = renderLive(<ChatThreadScreen conversationId={CONVERSATION_ID} />);
    await screen.findByText("Xin chào");
    await waitFor(() =>
      expect(observerOptions(client, chatKeys.catchUp(CONVERSATION_ID))).toBeDefined(),
    );
    const pages = observerOptions(client, chatKeys.messages(CONVERSATION_ID));
    expect(pages?.refetchInterval).toBeUndefined();
    expect(pages?.refetchOnWindowFocus).toBe(false);
    const catchUp = observerOptions(client, chatKeys.catchUp(CONVERSATION_ID));
    expect(catchUp?.refetchInterval).toBe(CHAT_POLL.catchUpMs);
    expect(catchUp?.refetchIntervalInBackground).toBe(false);
  });

  it("the catch-up reads only the newest page, not every page scrolled back through", async () => {
    const get = mockBackend();
    renderLive(<ChatThreadScreen conversationId={CONVERSATION_ID} />);
    await screen.findByText("Xin chào");
    await waitFor(() =>
      expect(get.mock.calls.filter(([url]) => String(url).endsWith("/messages"))).toHaveLength(2),
    );
    const reads = get.mock.calls
      .filter(([url]) => String(url).endsWith("/messages"))
      .map(([, config]) => (config as { params: Record<string, number> }).params);
    // The first page, then the catch-up: the newest page, no `before`, no `since`.
    expect(reads[1]).toEqual({ limit: 30 });
  });

  it("L-1: the header link and every badge share ONE unread-count request", async () => {
    const get = mockBackend();
    renderLive(
      <>
        <ChatHeaderLink className="" />
        <ChatUnreadBadge />
        <ChatUnreadBadge />
      </>,
    );
    expect(await screen.findAllByText("2")).toHaveLength(3);
    expect(get.mock.calls.filter(([url]) => String(url).endsWith("/unread-count"))).toHaveLength(1);
  });
});

describe("A.1 with the STOMP socket up", () => {
  it("subscribes to the thread, the presence and the customer's queue once, and polls only as a fallback", async () => {
    mockBackend();
    const live = fakeRealtime();
    const client = renderLive(
      <>
        <ChatHeaderLink className="" />
        <ChatUnreadBadge />
        <ChatThreadScreen conversationId={CONVERSATION_ID} />
      </>,
      live.connection,
    );
    await screen.findByText("Xin chào");
    live.connect();
    expect(live.subscribed().sort()).toEqual(
      [chatTopics.conversation(CONVERSATION_ID), chatTopics.presence, chatTopics.userQueue].sort(),
    );
    await waitFor(() =>
      expect(observerOptions(client, chatKeys.catchUp(CONVERSATION_ID))?.refetchInterval).toBe(
        CHAT_POLL.fallbackMs,
      ),
    );
    expect(observerOptions(client, chatKeys.unread())?.refetchInterval).toBe(CHAT_POLL.fallbackMs);
    expect(observerOptions(client, chatKeys.detail(CONVERSATION_ID))?.refetchInterval).toBe(
      CHAT_POLL.fallbackMs,
    );
  });

  it("a pushed message appears in the thread at once", async () => {
    mockBackend();
    const live = fakeRealtime();
    renderLive(<ChatThreadScreen conversationId={CONVERSATION_ID} />, live.connection);
    await screen.findByText("Xin chào");
    live.connect();
    live.push(chatTopics.conversation(CONVERSATION_ID), {
      type: "message.created",
      conversationId: CONVERSATION_ID,
      data: messageJson({ id: "m-9", seq: 9, body: "Bên em gửi báo giá ngay" }),
    });
    expect(await screen.findByText("Bên em gửi báo giá ngay")).toBeInTheDocument();
  });

  it("presence marks the person in charge online without a refetch", async () => {
    mockBackend({ conversation: { agentOnline: false } });
    const live = fakeRealtime();
    const client = renderLive(
      <ChatThreadScreen conversationId={CONVERSATION_ID} />,
      live.connection,
    );
    await screen.findByText(/nhân viên kinh doanh/);
    live.connect();
    // The catch-up after connecting has landed; the push comes after it.
    await waitFor(() => expect(client.isFetching()).toBe(0));
    live.push(chatTopics.presence, {
      type: "presence",
      conversationId: null,
      data: { userId: "a0000000-0000-4000-8000-000000000001", online: true },
    });
    expect(await screen.findByText(/Đang trực tuyến/)).toBeInTheDocument();
  });
});

describe("SF-UX-23: new messages while the customer reads older ones", () => {
  it("keeps the position and offers 'Tin nhắn mới', which goes to the end", async () => {
    const user = userEvent.setup();
    mockBackend();
    const client = renderLive(<ChatThreadScreen conversationId={CONVERSATION_ID} />);
    await screen.findByText("Xin chào");
    const log = screen.getByRole("log", { name: "Tin nhắn" });
    let top = 0;
    Object.defineProperty(log, "scrollHeight", { configurable: true, value: 2000 });
    Object.defineProperty(log, "clientHeight", { configurable: true, value: 400 });
    Object.defineProperty(log, "scrollTop", {
      configurable: true,
      get: () => top,
      set: (value: number) => (top = value),
    });
    top = 200; // reading an older card
    fireEvent.scroll(log);

    const arrived = chatMessageDtoSchema.parse(messageJson({ id: "m-2", seq: 2, body: "Mới" }));
    act(() =>
      client.setQueryData<MessagePages>(chatKeys.messages(CONVERSATION_ID), (data) =>
        upsertMessages(data, [arrived]),
      ),
    );
    const pill = await screen.findByRole("button", { name: "Tin nhắn mới" });
    expect(top).toBe(200);
    // jsdom lays nothing out: the new message stands at the end of the log.
    const newest = log.firstElementChild!.lastElementChild!.firstElementChild!;
    newest.getBoundingClientRect = () => ({ top: 1900 - top }) as DOMRect;
    await user.click(pill);
    expect(top).toBe(1600);
    expect(screen.queryByRole("button", { name: "Tin nhắn mới" })).not.toBeInTheDocument();
  });
});

describe("what the talk is attached to, in its docket (SF-UX-22, -26, -27)", () => {
  const contexts = [
    { id: "x1", kind: "ORDER", refId: ORDER_ID, label: "SO-1", status: "PENDING_CONTRACT" },
    { id: "x2", kind: "CONTRACT", refId: CONTRACT_ID, label: "HD-1", status: "SENT" },
    { id: "x3", kind: "PRODUCTION_ORDER", refId: "po-1", label: "PO-DEMO-0001" },
  ];

  const docket = () => screen.findByRole("complementary", { name: "Hồ sơ đơn" });

  it("opens the order and its contract, and hides the production order", async () => {
    mockBackend({ conversation: { contexts } });
    renderLive(<ChatThreadScreen conversationId={CONVERSATION_ID} />);
    const beside = await docket();
    expect(await within(beside).findByRole("link", { name: /^Mở trang đơn/ })).toHaveAttribute(
      "href",
      `/account/orders/${ORDER_ID}`,
    );
    const papers = within(within(beside).getByRole("list", { name: "Hồ sơ của đơn" }));
    expect(papers.getByRole("link", { name: /^Hợp đồng/ })).toHaveAttribute(
      "href",
      `/account/orders/${ORDER_ID}?tab=contract`,
    );
    expect(beside).not.toHaveTextContent("PO-DEMO-0001");
    expect(beside).not.toHaveTextContent("Đơn sản xuất");
  });

  it("lies in plain sight beside the talk, and can be put away and back", async () => {
    mockBackend({ conversation: { contexts } });
    const user = userEvent.setup();
    renderLive(<ChatThreadScreen conversationId={CONVERSATION_ID} />);
    const beside = await docket();
    expect(beside).toHaveClass("xl:flex");
    await user.click(screen.getByRole("button", { name: "Ẩn hồ sơ đơn" }));
    expect(beside).toHaveClass("xl:hidden");
    await user.click(screen.getAllByRole("button", { name: "Xem hồ sơ đơn" })[0]!);
    expect(beside).toHaveClass("xl:flex");
  });

  it("in a narrow window is laid over the talk: takes the keyboard, closes on Escape, gives it back", async () => {
    mockBackend({ conversation: { contexts } });
    const user = userEvent.setup();
    renderLive(<ChatThreadScreen conversationId={CONVERSATION_ID} />);
    const beside = await docket();
    const call = screen.getByRole("button", { name: "Xem hồ sơ đơn" });
    await user.click(call);
    const way = within(beside).getByRole("button", { name: "Về cuộc trò chuyện" });
    expect(way).toHaveFocus();
    expect(beside).not.toHaveClass("max-xl:hidden");
    await user.keyboard("{Escape}");
    expect(beside).toHaveClass("max-xl:hidden");
    expect(call).toHaveFocus();
  });

  it("links a product back to its storefront page by its slug", async () => {
    mockBackend({
      conversation: {
        contexts: [
          {
            id: "v1",
            kind: "VARIANT",
            refId: "60e3b397-b139-326f-b8ff-67835eb4190c",
            label: "Hộp giấy đựng bánh in logo - cỡ M",
            status: "PUBLISHED",
            slug: "hop-banh-m",
          },
        ],
      },
    });
    renderLive(<ChatThreadScreen conversationId={CONVERSATION_ID} />);
    expect(
      await screen.findByRole("link", { name: "Sản phẩm: Hộp giấy đựng bánh in logo - cỡ M" }),
    ).toHaveAttribute("href", "/catalog/variants/hop-banh-m");
  });

  it("promises nothing when the BE does not say it is business hours", async () => {
    mockBackend({ conversation: { withinBusinessHours: null } });
    renderLive(<ChatThreadScreen conversationId={CONVERSATION_ID} />);
    await screen.findByText(/nhân viên kinh doanh/);
    expect(screen.queryByText(/ít phút|Dự kiến trả lời/)).not.toBeInTheDocument();
  });
});

describe("SF-UX-24: the signed copy sent in the thread", () => {
  it("the SENT contract says when the copy was sent and that we must confirm it", async () => {
    const contract = cardMessageJson(
      "CONTRACT",
      { contractId: CONTRACT_ID, number: "HD-1", orderId: ORDER_ID, status: "SENT" },
      {},
      { id: "card-1", seq: 1 },
    );
    const scan = messageJson({
      id: "m-2",
      seq: 2,
      kind: "ATTACHMENT",
      senderType: "CUSTOMER",
      body: null,
      sentAt: "2026-11-20T03:15:00Z",
      attachments: [{ id: "f1", fileName: "hd-da-ky.pdf", contentType: "application/pdf" }],
    });
    mockBackend({ items: [scan, contract] });
    renderLive(<ChatThreadScreen conversationId={CONVERSATION_ID} />);
    const card = await screen.findByRole("region", { name: /Hợp đồng HD-1/ });
    expect(within(card).getByText("Chờ chúng tôi xác nhận")).toBeInTheDocument();
    expect(within(card).getByRole("status")).toHaveTextContent(
      /Đã nhận tệp Quý khách gửi lúc .*, chúng tôi sẽ xác nhận/,
    );
    // Nothing is asked for a second time.
    expect(within(card).queryByRole("link", { name: "Ký hợp đồng" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Ký hợp đồng" })).not.toBeInTheDocument();
  });
});
