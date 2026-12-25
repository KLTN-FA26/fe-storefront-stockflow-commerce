import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { AxiosRequestConfig } from "axios";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { ChatThreadScreen } from "../components/chat-thread-screen";
import { messageElementId } from "../components/thread-log";

import {
  CONVERSATION_ID,
  cardMessageJson,
  conversationJson,
  messageJson,
  quotePayload,
} from "./fixtures";

// Chat by deal, option A, customer side (chat-deal-api.md; owner decisions 2026-12-05): the deals to choose from in the
// docket, the talk naming the deal it turns to, "Trả lời" joining the quoted message's deal, a chosen deal tagging what
// is sent.

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn(), back: vi.fn() }),
  usePathname: () => "/chat",
}));
vi.mock("../components/project-papers", () => ({ ProjectPapers: () => null }));

const PERMISSIONS = {
  roles: ["CUSTOMER"],
  permissions: ["chat-conversations:READ", "chat-conversations:UPDATE"],
  dataScope: "OWN",
};

const CUPS = "0193a0b4-0000-7000-8000-000000000012";
const BAGS = "0193f0c2-0000-7000-8000-000000000019";
const CUPS_TAG = { key: CUPS, design: false, label: "QT-0012 · SO-0034", quoteNumber: "QT-0012" };
const BAGS_TAG = { key: BAGS, design: false, label: "QT-0019", quoteNumber: "QT-0019" };

const MESSAGES = [
  messageJson({
    id: "d-1",
    seq: 1,
    body: "Gửi bản thiết kế",
    deal: { key: "DESIGN", design: true },
  }),
  messageJson({ id: "c-1", seq: 2, body: "Báo giá ly đã gửi", deal: CUPS_TAG }),
  messageJson({ id: "l-1", seq: 3, body: "Báo giá túi đang lập", deal: BAGS_TAG }),
  messageJson({ id: "u-1", seq: 4, body: "Chào anh chị" }),
];

function dealJson(key: string, quoteNumber: string, extra: Record<string, unknown> = {}) {
  return {
    key,
    label: quoteNumber,
    messageCount: 1,
    lastSeq: 2,
    quote: { id: key, number: quoteNumber, status: "SENT" },
    invoices: [],
    requests: [],
    ...extra,
  };
}

const DEALS = {
  conversationId: CONVERSATION_ID,
  total: 4,
  untagged: 1,
  design: { key: "DESIGN", messageCount: 1, lastSeq: 1 },
  deals: [
    dealJson(BAGS, "QT-0019"),
    dealJson(CUPS, "QT-0012", {
      label: "QT-0012 · SO-0034",
      order: {
        id: "o-1",
        number: "SO-0034",
        status: "CONFIRMED",
        total: 76140000,
        currency: "VND",
      },
    }),
  ],
};

function serve(deals: unknown = DEALS) {
  return vi
    .spyOn(api, "get")
    .mockImplementation(async (url: string, config?: AxiosRequestConfig) => {
      if (url === "/identity/me/permissions") return { data: PERMISSIONS };
      if (url.endsWith("/unread-count")) return { data: { conversations: 0, messages: 0 } };
      if (url.endsWith("/deals")) return { data: deals };
      // What the goods of a deal are called is read apart; here a deal goes by its numbers.
      if (url.startsWith("/orders/") || url.startsWith("/quotes/")) {
        throw new ApiError(503, "SERVICE_UNAVAILABLE", "offline");
      }
      if (url.endsWith("/messages")) {
        const deal = (config?.params as { deal?: string } | undefined)?.deal;
        const items = deal
          ? MESSAGES.filter(
              (message) => (message as { deal?: { key?: string } }).deal?.key === deal,
            )
          : MESSAGES;
        return { data: { items, lastSeq: 4 } };
      }
      return { data: conversationJson({ lastSeq: 4 }) };
    });
}

let post: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  signIn();
  post = vi.spyOn(api, "post").mockImplementation(async (_url: string, body: unknown) => ({
    data: messageJson({
      id: "sent-1",
      seq: 5,
      senderType: "CUSTOMER",
      body: (body as { text: string }).text,
    }),
  }));
});
afterEach(() => {
  vi.restoreAllMocks();
  signOut();
});

const choice = () => screen.findByRole("group", { name: "Lọc trò chuyện theo đơn" });
/** The line over the words that says which deal they will be sent with. */
const tagLine = () => screen.queryByText("Nói về");
const replyTo = (id: string) =>
  within(document.getElementById(messageElementId(id)) as HTMLElement).getByRole("button", {
    name: /^Trả lời tin nhắn/,
  });
/** The `POST` calls as `[url, body]`. */
const posts = () => post.mock.calls as unknown as Array<[string, unknown]>;
const sentBody = () =>
  (posts().find(([url]) => String(url).endsWith("/messages"))?.[1] ?? {}) as Record<
    string,
    unknown
  >;

async function type(text: string) {
  const user = userEvent.setup();
  await user.type(screen.getByRole("textbox", { name: "Nội dung tin nhắn" }), text);
  await user.click(screen.getByRole("button", { name: "Gửi tin nhắn" }));
  return user;
}

describe("the deals to choose from", () => {
  it("reads Tất cả | one per deal | Thiết kế, and the talk names a deal where it turns to it", async () => {
    serve();
    renderWithProviders(<ChatThreadScreen conversationId={CONVERSATION_ID} />);
    const group = await choice();
    const names = within(group)
      .getAllByRole("button")
      .map((button) => button.getAttribute("title") ?? button.textContent);
    // Deals in a fixed order, oldest key first; not the BE's latest-message order.
    expect(names).toEqual(["Tất cả", "Thiết kế", "QT-0012 · SO-0034", "QT-0019"]);
    expect(within(group).getByRole("button", { name: "Tất cả" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    const cups = document.getElementById(messageElementId("c-1"));
    expect(within(cups as HTMLElement).getByText("QT-0012 · SO-0034")).toBeInTheDocument();
    expect(screen.getByText("Chào anh chị")).toBeInTheDocument();
  });

  it("chosen, a deal opens its docket and leaves in the talk what was said about it; chosen again, all", async () => {
    serve();
    renderWithProviders(<ChatThreadScreen conversationId={CONVERSATION_ID} />);
    const user = userEvent.setup();
    const cups = within(await choice()).getByRole("button", { name: "QT-0012 · SO-0034" });
    await user.click(cups);
    expect(await screen.findByText(/Chỉ hiện tin nhắn về/)).toHaveTextContent("QT-0012 · SO-0034");
    expect(cups).toHaveAttribute("aria-pressed", "true");
    await waitFor(() => expect(screen.queryByText("Chào anh chị")).not.toBeInTheDocument());
    const docket = screen.getByRole("complementary", { name: "Hồ sơ đơn" });
    expect(within(docket).getByRole("link", { name: /^Mở trang đơn/ })).toHaveAttribute(
      "href",
      "/account/orders/o-1",
    );

    await user.click(cups);
    expect(await screen.findByText("Chào anh chị")).toBeInTheDocument();
    expect(screen.queryByText(/Chỉ hiện tin nhắn về/)).not.toBeInTheDocument();
  });

  it("the line over a filtered talk leads back to all of it", async () => {
    serve();
    renderWithProviders(<ChatThreadScreen conversationId={CONVERSATION_ID} />, {
      searchParams: `?deal=${BAGS}`,
    });
    await userEvent.setup().click(await screen.findByRole("button", { name: "Xem tất cả" }));
    expect(await screen.findByText("Chào anh chị")).toBeInTheDocument();
  });

  it("offers no choice when there is one thing to talk about", async () => {
    serve({ ...DEALS, deals: [DEALS.deals[1]], design: { key: "DESIGN", messageCount: 0 } });
    renderWithProviders(<ChatThreadScreen conversationId={CONVERSATION_ID} />);
    await screen.findByText("Chào anh chị");
    await screen.findByRole("link", { name: /^Mở trang đơn/ });
    expect(
      screen.queryByRole("group", { name: "Lọc trò chuyện theo đơn" }),
    ).not.toBeInTheDocument();
  });
});

describe("a deal filter", () => {
  it("reads that deal's messages only; a message of no deal shows only under Tất cả", async () => {
    const get = serve();
    renderWithProviders(<ChatThreadScreen conversationId={CONVERSATION_ID} />, {
      searchParams: `?deal=${BAGS}`,
    });
    expect(await screen.findByText("Báo giá túi đang lập")).toBeInTheDocument();
    await waitFor(() =>
      expect(
        get.mock.calls.some(
          ([url, config]) =>
            String(url).endsWith("/messages") &&
            (config?.params as { deal?: string } | undefined)?.deal === BAGS,
        ),
      ).toBe(true),
    );
    expect(screen.queryByText("Chào anh chị")).not.toBeInTheDocument();
    expect(screen.queryByText("Báo giá ly đã gửi")).not.toBeInTheDocument();
  });

  it("an unknown deal in the URL falls back to the whole thread", async () => {
    serve();
    renderWithProviders(<ChatThreadScreen conversationId={CONVERSATION_ID} />, {
      searchParams: "?deal=nope",
    });
    const group = await choice();
    await waitFor(() =>
      expect(within(group).getByRole("button", { name: "Tất cả" })).toHaveAttribute(
        "aria-pressed",
        "true",
      ),
    );
    expect(await screen.findByText("Chào anh chị")).toBeInTheDocument();
    expect(tagLine()).not.toBeInTheDocument();
  });

  it("tags what is sent with the filter's deal, said over the words as Nói về <deal>", async () => {
    serve();
    renderWithProviders(<ChatThreadScreen conversationId={CONVERSATION_ID} />, {
      searchParams: `?deal=${BAGS}`,
    });
    await screen.findByText("Báo giá túi đang lập");
    expect(tagLine()?.parentElement).toHaveTextContent(/^Nói về\s*QT-0019$/);
    await type("Túi cỡ vừa");
    await waitFor(() => expect(sentBody()).toMatchObject({ text: "Túi cỡ vừa", deal: BAGS }));
  });

  it("brings the tag back after a send: its × was for that message only", async () => {
    serve();
    renderWithProviders(<ChatThreadScreen conversationId={CONVERSATION_ID} />, {
      searchParams: `?deal=${BAGS}`,
    });
    await screen.findByText("Báo giá túi đang lập");
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Bỏ gắn" }));
    await type("Chung");
    await waitFor(() => expect(sentBody()).toMatchObject({ text: "Chung" }));
    expect(await screen.findByText("Nói về")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Bỏ gắn" })).toBeEnabled();
  });

  it("asks for no deal's messages before the deals are known, and drops an unknown key", async () => {
    const get = serve();
    let release: () => void = () => undefined;
    const ready = new Promise<void>((resolve) => (release = resolve));
    const base = get.getMockImplementation();
    get.mockImplementation(async (url: string, config?: AxiosRequestConfig) => {
      if (url.endsWith("/deals")) await ready;
      return base!(url, config);
    });
    renderWithProviders(<ChatThreadScreen conversationId={CONVERSATION_ID} />, {
      searchParams: "?deal=gone",
    });
    await screen.findByText("Chào anh chị");
    const dealCalls = () =>
      get.mock.calls.filter(
        ([url, config]) =>
          String(url).endsWith("/messages") &&
          (config?.params as { deal?: string } | undefined)?.deal !== undefined,
      );
    expect(dealCalls()).toHaveLength(0);
    release();
    expect(within(await choice()).getByRole("button", { name: "Tất cả" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(dealCalls()).toHaveLength(0);
  });

  it("marks read only in Tất cả: a filtered view's newest message is not the thread's", async () => {
    serve();
    const readCalls = () => posts().filter(([url]) => String(url).endsWith("/read"));
    const view = renderWithProviders(<ChatThreadScreen conversationId={CONVERSATION_ID} />, {
      searchParams: `?deal=${BAGS}`,
    });
    await screen.findByText("Báo giá túi đang lập");
    expect(readCalls()).toHaveLength(0);
    view.unmount();
    renderWithProviders(<ChatThreadScreen conversationId={CONVERSATION_ID} />);
    await screen.findByText("Chào anh chị");
    await waitFor(() => expect(readCalls()).toHaveLength(1));
    expect(readCalls()[0]?.[1]).toEqual({ seq: 4 });
  });

  it("× on the tag sends the message with no deal", async () => {
    serve();
    renderWithProviders(<ChatThreadScreen conversationId={CONVERSATION_ID} />, {
      searchParams: `?deal=${BAGS}`,
    });
    await screen.findByText("Báo giá túi đang lập");
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Bỏ gắn" }));
    expect(tagLine()).not.toBeInTheDocument();
    await type("Chung");
    await waitFor(() => expect(sentBody()).toMatchObject({ text: "Chung" }));
    expect(sentBody()).not.toHaveProperty("deal");
  });
});

describe("a send refused for its tag is never lost (CHAT_DEAL_NOT_FOUND)", () => {
  const refuseTagged = (code: string) =>
    post.mockImplementation(async (_url: string, body: unknown) => {
      const sent = body as { text: string; deal?: string; replyToId?: string };
      if (sent.deal || sent.replyToId) throw new ApiError(404, code, "not found");
      return {
        data: messageJson({ id: "sent-2", seq: 6, senderType: "CUSTOMER", body: sent.text }),
      };
    });
  const bodies = () =>
    posts()
      .filter(([url]) => String(url).endsWith("/messages"))
      .map(([, body]) => body as Record<string, unknown>);

  it("keeps it in the talk, drops the tag, says so, and Gửi lại sends it untagged", async () => {
    serve();
    refuseTagged("CHAT_DEAL_NOT_FOUND");
    renderWithProviders(<ChatThreadScreen conversationId={CONVERSATION_ID} />, {
      searchParams: `?deal=${BAGS}`,
    });
    await screen.findByText("Báo giá túi đang lập");
    const user = await type("Túi cỡ vừa");
    await waitFor(() => expect(bodies()).toHaveLength(1));
    // It has no deal any more: it waits with the rest of the talk, not under the filter it was refused for.
    await user.click(await screen.findByRole("button", { name: "Xem tất cả" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Đã bỏ gắn");
    expect(tagLine()).not.toBeInTheDocument();
    expect(screen.getByRole("log")).toHaveTextContent("Túi cỡ vừa");
    await user.click(screen.getByRole("button", { name: "Gửi lại" }));
    await waitFor(() => expect(bodies()).toHaveLength(2));
    const [first, second] = bodies();
    expect(first).toMatchObject({ text: "Túi cỡ vừa", deal: BAGS });
    expect(second).toMatchObject({ text: "Túi cỡ vừa" });
    expect(second).not.toHaveProperty("deal");
    // What is sent changed, so it is a new message to the BE, not a retry of the refused one.
    expect(second?.clientMessageId).not.toBe(first?.clientMessageId);
    await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
  });

  it("a reply refused the same way drops the reply and keeps the text", async () => {
    serve();
    refuseTagged("CHAT_MESSAGE_NOT_FOUND");
    renderWithProviders(<ChatThreadScreen conversationId={CONVERSATION_ID} />);
    await screen.findByText("Chào anh chị");
    const user = userEvent.setup();
    await user.click(replyTo("c-1"));
    await type("Đồng ý");
    expect(await screen.findByRole("alert")).toHaveTextContent("Đã bỏ trả lời");
    expect(screen.queryByRole("button", { name: "Bỏ trả lời" })).not.toBeInTheDocument();
    expect(screen.getByRole("log")).toHaveTextContent("Đồng ý");
    await user.click(screen.getByRole("button", { name: "Gửi lại" }));
    await waitFor(() => expect(bodies()).toHaveLength(2));
    expect(bodies()[1]).not.toHaveProperty("replyToId");
  });
});

describe("Trả lời", () => {
  it("under a filter sends the quoted id and the filter's deal, for a quoted message with no deal", async () => {
    serve();
    renderWithProviders(<ChatThreadScreen conversationId={CONVERSATION_ID} />, {
      searchParams: `?deal=${BAGS}`,
    });
    await screen.findByText("Báo giá túi đang lập");
    const user = userEvent.setup();
    await user.click(replyTo("l-1"));
    // What is answered stands in the place of the tag.
    expect(tagLine()).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Bỏ trả lời" })).toBeInTheDocument();
    await type("Đồng ý");
    await waitFor(() =>
      expect(sentBody()).toMatchObject({ text: "Đồng ý", replyToId: "l-1", deal: BAGS }),
    );
  });

  it("in Tất cả sends only the quoted id: the reply takes the quoted message's deal", async () => {
    serve();
    renderWithProviders(<ChatThreadScreen conversationId={CONVERSATION_ID} />);
    await screen.findByText("Chào anh chị");
    const user = userEvent.setup();
    await user.click(replyTo("u-1"));
    // The customer writes at once: the caret is in the words already.
    expect(screen.getByRole("textbox", { name: "Nội dung tin nhắn" })).toHaveFocus();
    await type("Vâng");
    await waitFor(() => expect(sentBody()).toMatchObject({ text: "Vâng", replyToId: "u-1" }));
    expect(sentBody()).not.toHaveProperty("deal");
  });

  it("has no Gắn vào deal: tagging is ours only", async () => {
    serve();
    renderWithProviders(<ChatThreadScreen conversationId={CONVERSATION_ID} />);
    await screen.findByText("Chào anh chị");
    expect(screen.queryByText(/Gắn vào/)).not.toBeInTheDocument();
  });
});

describe("the docket opens at one deal", () => {
  it("at the one spoken of last, else at the one that waits for the customer", async () => {
    serve();
    const { unmount } = renderWithProviders(<ChatThreadScreen conversationId={CONVERSATION_ID} />);
    const docket = () => screen.findByRole("complementary", { name: "Hồ sơ đơn" });
    // Both were spoken of as late: the first by age, which is an order.
    expect(
      await within(await docket()).findByRole("heading", { name: /SO-0034/ }),
    ).toBeInTheDocument();
    unmount();

    const waiting = cardMessageJson(
      "QUOTE",
      quotePayload({ quoteId: BAGS, number: "QT-0019" }),
      { customerActions: ["ACCEPT", "REQUEST_CHANGES"] },
      { id: "q-1", seq: 5, deal: BAGS_TAG },
    );
    MESSAGES.push(waiting);
    renderWithProviders(<ChatThreadScreen conversationId={CONVERSATION_ID} />);
    expect(
      await within(await docket()).findByRole("button", { name: "Trả lời báo giá" }),
    ).toBeInTheDocument();
    MESSAGES.pop();
  });
});
