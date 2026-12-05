import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { AxiosRequestConfig } from "axios";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { ChatThreadScreen } from "../components/chat-thread-screen";
import { messageElementId } from "../components/thread-log";

import { CONVERSATION_ID, conversationJson, messageJson } from "./fixtures";

// Chat by deal, option A, customer side (chat-deal-api.md; owner decisions 2026-12-05): the filter row, a tag on every
// message, "Trả lời" joining the quoted message's deal, a filter tagging what is sent, and the panel grouped by deal.

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn(), back: vi.fn() }),
  usePathname: () => "/chat",
}));
vi.mock("../components/project-dossier", () => ({ ProjectDossier: () => null }));

const PERMISSIONS = {
  roles: ["CUSTOMER"],
  permissions: ["chat-conversations:READ", "chat-conversations:UPDATE"],
  dataScope: "OWN",
};

const CUPS = "0193a0b4-0000-7000-8000-000000000012";
const LIDS = "0193f0c2-0000-7000-8000-000000000019";
const CUPS_TAG = { key: CUPS, design: false, label: "QT-0012 · SO-0034", quoteNumber: "QT-0012" };
const LIDS_TAG = { key: LIDS, design: false, label: "QT-0019", quoteNumber: "QT-0019" };

const MESSAGES = [
  messageJson({
    id: "d-1",
    seq: 1,
    body: "Gửi file thiết kế",
    deal: { key: "DESIGN", design: true },
  }),
  messageJson({ id: "c-1", seq: 2, body: "Báo giá ly đã gửi", deal: CUPS_TAG }),
  messageJson({ id: "l-1", seq: 3, body: "Báo giá nắp đang lập", deal: LIDS_TAG }),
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
    dealJson(LIDS, "QT-0019"),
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

const filterRow = () => screen.findByRole("toolbar", { name: "Lọc theo giao dịch" });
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

describe("the filter row and the tags", () => {
  it("reads Tất cả | one chip per deal | Thiết kế, and tags each message with its deal", async () => {
    serve();
    renderWithProviders(<ChatThreadScreen conversationId={CONVERSATION_ID} />);
    const row = await filterRow();
    const chips = within(row)
      .getAllByRole("button")
      .map((chip) => chip.getAttribute("title"));
    // Deals in a fixed order, oldest key first; not the BE's latest-message order.
    expect(chips).toEqual(["Tất cả", "QT-0012 · SO-0034", "QT-0019", "Thiết kế"]);
    expect(within(row).getByRole("button", { name: /Tất cả/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    const cups = document.getElementById(messageElementId("c-1"));
    expect(within(cups as HTMLElement).getByText("QT-0012 · SO-0034")).toBeInTheDocument();
    expect(screen.getByText("Chào anh chị")).toBeInTheDocument();
  });

  it("from four deals, folds them into one Giao dịch n menu", async () => {
    const many = ["01", "02", "03", "04"].map((n) =>
      dealJson(`0193d000-0000-7000-8000-0000000000${n}`, `QT-00${n}`),
    );
    serve({ ...DEALS, deals: many });
    renderWithProviders(<ChatThreadScreen conversationId={CONVERSATION_ID} />);
    const row = await filterRow();
    expect(within(row).queryByRole("button", { name: /QT-0001/ })).not.toBeInTheDocument();
    const user = userEvent.setup();
    await user.click(within(row).getByRole("button", { name: /Giao dịch 4/ }));
    expect(await screen.findAllByRole("menuitem")).toHaveLength(4);
  });

  it("shows no filter row when there is nothing to filter by", async () => {
    serve({ ...DEALS, deals: [], design: { key: "DESIGN", messageCount: 0 } });
    renderWithProviders(<ChatThreadScreen conversationId={CONVERSATION_ID} />);
    await screen.findByText("Chào anh chị");
    expect(screen.queryByRole("toolbar", { name: "Lọc theo giao dịch" })).not.toBeInTheDocument();
  });
});

describe("a deal filter", () => {
  it("reads that deal's messages only; a message of no deal shows only under Tất cả", async () => {
    const get = serve();
    renderWithProviders(<ChatThreadScreen conversationId={CONVERSATION_ID} />, {
      searchParams: `?deal=${LIDS}`,
    });
    expect(await screen.findByText("Báo giá nắp đang lập")).toBeInTheDocument();
    await waitFor(() =>
      expect(
        get.mock.calls.some(
          ([url, config]) =>
            String(url).endsWith("/messages") &&
            (config?.params as { deal?: string } | undefined)?.deal === LIDS,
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
    const row = await filterRow();
    await waitFor(() =>
      expect(within(row).getByRole("button", { name: /Tất cả/ })).toHaveAttribute(
        "aria-pressed",
        "true",
      ),
    );
    expect(await screen.findByText("Chào anh chị")).toBeInTheDocument();
    expect(screen.queryByText("Gắn:")).not.toBeInTheDocument();
  });

  it("tags what is sent with the filter's deal, shown as Gắn: <deal>", async () => {
    serve();
    renderWithProviders(<ChatThreadScreen conversationId={CONVERSATION_ID} />, {
      searchParams: `?deal=${LIDS}`,
    });
    await screen.findByText("Báo giá nắp đang lập");
    expect(screen.getByText("Gắn:")).toBeInTheDocument();
    await type("Nắp 90mm");
    await waitFor(() => expect(sentBody()).toMatchObject({ text: "Nắp 90mm", deal: LIDS }));
  });

  it("brings the Gắn chip back after a send: its × was for that message only", async () => {
    serve();
    renderWithProviders(<ChatThreadScreen conversationId={CONVERSATION_ID} />, {
      searchParams: `?deal=${LIDS}`,
    });
    await screen.findByText("Báo giá nắp đang lập");
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Bỏ gắn" }));
    await type("Chung");
    await waitFor(() => expect(sentBody()).toMatchObject({ text: "Chung" }));
    expect(await screen.findByText("Gắn:")).toBeInTheDocument();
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
    const row = await filterRow();
    expect(within(row).getByRole("button", { name: /Tất cả/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(dealCalls()).toHaveLength(0);
  });

  it("marks read only in Tất cả: a filtered view's newest message is not the thread's", async () => {
    serve();
    const readCalls = () => posts().filter(([url]) => String(url).endsWith("/read"));
    const view = renderWithProviders(<ChatThreadScreen conversationId={CONVERSATION_ID} />, {
      searchParams: `?deal=${LIDS}`,
    });
    await screen.findByText("Báo giá nắp đang lập");
    expect(readCalls()).toHaveLength(0);
    view.unmount();
    renderWithProviders(<ChatThreadScreen conversationId={CONVERSATION_ID} />);
    await screen.findByText("Chào anh chị");
    await waitFor(() => expect(readCalls()).toHaveLength(1));
    expect(readCalls()[0]?.[1]).toEqual({ seq: 4 });
  });

  it("× on the Gắn chip sends the message with no deal", async () => {
    serve();
    renderWithProviders(<ChatThreadScreen conversationId={CONVERSATION_ID} />, {
      searchParams: `?deal=${LIDS}`,
    });
    await screen.findByText("Báo giá nắp đang lập");
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Bỏ gắn" }));
    expect(screen.queryByText("Gắn:")).not.toBeInTheDocument();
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

  it("keeps the text, drops the Gắn chip, says so, and the next click sends it untagged", async () => {
    serve();
    refuseTagged("CHAT_DEAL_NOT_FOUND");
    renderWithProviders(<ChatThreadScreen conversationId={CONVERSATION_ID} />, {
      searchParams: `?deal=${LIDS}`,
    });
    await screen.findByText("Báo giá nắp đang lập");
    const user = await type("Nắp 90mm");
    expect(await screen.findByRole("alert")).toHaveTextContent("Đã bỏ gắn");
    expect(screen.queryByText("Gắn:")).not.toBeInTheDocument();
    const box = screen.getByRole("textbox", { name: "Nội dung tin nhắn" });
    expect(box).toHaveValue("Nắp 90mm");
    await user.click(screen.getByRole("button", { name: "Gửi tin nhắn" }));
    await waitFor(() => expect(bodies()).toHaveLength(2));
    const [first, second] = bodies();
    expect(first).toMatchObject({ text: "Nắp 90mm", deal: LIDS });
    expect(second).toMatchObject({ text: "Nắp 90mm" });
    expect(second).not.toHaveProperty("deal");
    // What is sent changed, so it is a new message to the BE, not a retry of the refused one.
    expect(second?.clientMessageId).not.toBe(first?.clientMessageId);
    await waitFor(() => expect(box).toHaveValue(""));
  });

  it("a reply refused the same way drops the reply and keeps the text", async () => {
    serve();
    refuseTagged("CHAT_MESSAGE_NOT_FOUND");
    renderWithProviders(<ChatThreadScreen conversationId={CONVERSATION_ID} />);
    await screen.findByText("Chào anh chị");
    const user = userEvent.setup();
    const quoted = document.getElementById(messageElementId("c-1")) as HTMLElement;
    await user.click(within(quoted).getByRole("button", { name: "Trả lời" }));
    await type("Đồng ý");
    expect(await screen.findByRole("alert")).toHaveTextContent("Đã bỏ trả lời");
    expect(screen.queryByRole("button", { name: "Bỏ trả lời" })).not.toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Nội dung tin nhắn" })).toHaveValue("Đồng ý");
    await user.click(screen.getByRole("button", { name: "Gửi tin nhắn" }));
    await waitFor(() => expect(bodies()).toHaveLength(2));
    expect(bodies()[1]).not.toHaveProperty("replyToId");
  });
});

describe("Trả lời", () => {
  it("under a filter sends the quoted id and the filter's deal, for a quoted message with no deal", async () => {
    serve();
    renderWithProviders(<ChatThreadScreen conversationId={CONVERSATION_ID} />, {
      searchParams: `?deal=${LIDS}`,
    });
    await screen.findByText("Báo giá nắp đang lập");
    const user = userEvent.setup();
    const quoted = document.getElementById(messageElementId("l-1")) as HTMLElement;
    await user.click(within(quoted).getByRole("button", { name: "Trả lời" }));
    // The reply chip replaces the Gắn chip.
    expect(screen.queryByText("Gắn:")).not.toBeInTheDocument();
    await type("Đồng ý");
    await waitFor(() =>
      expect(sentBody()).toMatchObject({ text: "Đồng ý", replyToId: "l-1", deal: LIDS }),
    );
  });

  it("in Tất cả sends only the quoted id: the reply takes the quoted message's deal", async () => {
    serve();
    renderWithProviders(<ChatThreadScreen conversationId={CONVERSATION_ID} />);
    await screen.findByText("Chào anh chị");
    const user = userEvent.setup();
    const quoted = document.getElementById(messageElementId("u-1")) as HTMLElement;
    await user.click(within(quoted).getByRole("button", { name: "Trả lời" }));
    await type("Vâng");
    await waitFor(() => expect(sentBody()).toMatchObject({ text: "Vâng", replyToId: "u-1" }));
    expect(sentBody()).not.toHaveProperty("deal");
  });

  it("has no Gắn vào deal: tagging is Sales' only", async () => {
    serve();
    renderWithProviders(<ChatThreadScreen conversationId={CONVERSATION_ID} />);
    await screen.findByText("Chào anh chị");
    expect(screen.queryByText(/Gắn vào/)).not.toBeInTheDocument();
  });
});

describe("the panel, grouped by deal", () => {
  it("has a block per deal, an order's or Chưa lên đơn", async () => {
    serve();
    renderWithProviders(<ChatThreadScreen conversationId={CONVERSATION_ID} />);
    await filterRow();
    expect((await screen.findAllByText("Chưa lên đơn")).length).toBeGreaterThan(0);
    expect(screen.getAllByText("SO-0034").length).toBeGreaterThan(0);
  });
});
