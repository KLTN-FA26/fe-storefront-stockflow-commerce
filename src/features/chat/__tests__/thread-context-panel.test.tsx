import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { AxiosRequestConfig } from "axios";
import { afterEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { renderWithProviders } from "@/test/render";

import { ChatListScreen } from "../components/chat-list-screen";
import { ThreadContextDisclosure, ThreadSidePanel } from "../components/thread-context-panel";
import { ThreadHeader } from "../components/thread-header";
import { ThreadTop } from "../components/thread-top";
import { contextRowsOf, contextStatusMeta } from "../context-status";
import { chatConversationDtoSchema } from "../schemas";

import { conversationJson } from "./fixtures";

// The owner's 2026-12-04 layout: a compact header, what the conversation is about in a right panel (desktop) or one
// folded row (phone), and the customer's projects listed before they have a conversation.

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => "/chat",
}));
vi.mock("../components/project-dossier", () => ({ ProjectDossier: () => null }));

const ORDER_ID = "0a000000-0000-4000-8000-000000000001";
const CONTEXTS = [
  {
    id: "x1",
    kind: "QUOTE",
    refId: "q-1",
    label: "QT-1",
    status: "SENT",
    attachedAt: "2026-12-01T01:00:00Z",
  },
  {
    id: "x2",
    kind: "ORDER",
    refId: ORDER_ID,
    label: "SO-1",
    status: "PENDING_PAYMENT",
    attachedAt: "2026-12-03T01:00:00Z",
  },
  {
    id: "x3",
    kind: "CONTRACT",
    refId: "k-1",
    label: "HD-1",
    status: "SENT",
    attachedAt: "2026-12-02T01:00:00Z",
  },
  {
    id: "x4",
    kind: "EINVOICE",
    refId: "e-1",
    label: "EINV-1",
    status: "ISSUED",
    attachedAt: "2026-12-04T01:00:00Z",
  },
  {
    id: "x5",
    kind: "DESIGN_PROJECT",
    refId: "p-1",
    label: "Thái",
    status: "ACTIVE",
    attachedAt: "2026-11-30T01:00:00Z",
  },
  { id: "x6", kind: "PRODUCTION_ORDER", refId: "po-1", label: "PO-1", status: "SENT" },
];
const conversation = chatConversationDtoSchema.parse(
  conversationJson({ general: true, project: null, contexts: CONTEXTS }),
);

const pageOf = (items: unknown[], totalElements = items.length) => ({
  items,
  page: 0,
  size: 20,
  totalElements,
  totalPages: 1,
  hasNext: false,
  hasPrevious: false,
});

/**
 * The inbox's page holds `items`; a list filtered by `projectId` (the per-project probe) answers from `byProject`,
 * so a project whose conversations sit on another page still says it has some.
 */
function serve(items: unknown[] = [], byProject: Record<string, number> = {}) {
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
      const params: unknown = config?.params;
      const projectId =
        params && typeof params === "object"
          ? (params as Record<string, unknown>).projectId
          : undefined;
      if (typeof projectId === "string") return { data: pageOf([], byProject[projectId] ?? 0) };
      return { data: pageOf(items) };
    });
}

afterEach(() => vi.restoreAllMocks());

describe("the thread header stays one compact block", () => {
  it("names no document and links no after-sales request, however many contexts", () => {
    serve();
    renderWithProviders(<ThreadHeader conversation={conversation} />);
    const header = screen.getByRole("banner");
    expect(within(header).queryByRole("list")).not.toBeInTheDocument();
    expect(header).not.toHaveTextContent("QT-1");
    expect(header).not.toHaveTextContent("Yêu cầu huỷ / trả hàng");
    expect(header).toHaveTextContent("Sale: Nguyễn Minh (Sale)");
  });

  it("is one row: the title is one truncated line carrying its full text as the title attribute", () => {
    serve();
    renderWithProviders(<ThreadHeader conversation={conversation} />);
    const heading = screen.getByRole("heading", { level: 1 });
    expect(heading).toHaveClass("truncate");
    expect(heading).not.toHaveClass("line-clamp-2");
    expect(heading).toHaveAttribute("title", heading.textContent);
  });

  it("shows out-of-hours as a short label; the full sentence is sr-only and its tooltip", async () => {
    serve();
    const user = userEvent.setup();
    const offHours = chatConversationDtoSchema.parse(
      conversationJson({ withinBusinessHours: false, expectedResponseAt: null }),
    );
    renderWithProviders(<ThreadHeader conversation={offHours} />);
    const header = screen.getByRole("banner");
    const short = within(header).getByText("Ngoài giờ");
    expect(short).toHaveAttribute("aria-hidden");
    const sentence = within(header).getByText(/^Ngoài giờ làm việc: tin nhắn của bạn được giữ lại/);
    expect(sentence).toHaveClass("sr-only");
    await user.hover(short);
    expect(await screen.findByRole("tooltip")).toHaveTextContent(/Sale sẽ phản hồi khi vào ca/);
  });

  it("keeps title, status and Sale on the left and puts the hints at the right end", () => {
    serve();
    const waiting = chatConversationDtoSchema.parse(
      conversationJson({ status: "ACTIVE", waitingOn: "SALES", withinBusinessHours: false }),
    );
    renderWithProviders(<ThreadHeader conversation={waiting} />);
    const header = screen.getByRole("banner");
    const hints = header.querySelector('[data-slot="thread-hints"]') as HTMLElement;
    expect(hints).toHaveClass("ml-auto");
    expect(within(hints).getByText("Chờ Sale")).toBeInTheDocument();
    expect(within(hints).getByText("Ngoài giờ")).toBeInTheDocument();
    expect(within(hints).queryByText("Sale:")).not.toBeInTheDocument();
    const left = screen.getByRole("heading", { level: 1 }).parentElement as HTMLElement;
    expect(within(left).getByText("Sale:")).toBeInTheDocument();
  });

  it("says who is waited on in a few words, the full phrase still there", () => {
    serve();
    const waiting = chatConversationDtoSchema.parse(
      conversationJson({ status: "ACTIVE", waitingOn: "SALES" }),
    );
    renderWithProviders(<ThreadHeader conversation={waiting} />);
    const header = screen.getByRole("banner");
    expect(within(header).getByText("Chờ Sale")).toHaveAttribute("aria-hidden");
    expect(within(header).getByText("Đang chờ Sale trả lời")).toHaveClass("sr-only");
  });
});

describe("the right panel folds to a rail", () => {
  afterEach(() => window.localStorage.clear());

  it("opens by default, folds on Thu gọn, remembers it, and Mở rộng restores it", async () => {
    serve();
    const user = userEvent.setup();
    const first = renderWithProviders(
      <ThreadSidePanel conversation={conversation} contractOrders={{}} />,
    );
    const panel = screen.getByRole("complementary", { name: "Nội dung đang trao đổi" });
    expect(
      within(panel).getByRole("heading", { name: "Nội dung đang trao đổi" }),
    ).toBeInTheDocument();
    await user.click(within(panel).getByRole("button", { name: "Thu gọn" }));
    expect(panel).toHaveClass("w-10");
    expect(within(panel).queryByRole("heading")).not.toBeInTheDocument();
    expect(window.localStorage.getItem("stockflow:storefront:chat:panel-collapsed")).toBe("true");
    first.unmount();

    renderWithProviders(<ThreadSidePanel conversation={conversation} contractOrders={{}} />);
    const again = screen.getByRole("complementary", { name: "Nội dung đang trao đổi" });
    const expand = await within(again).findByRole("button", { name: "Mở rộng" });
    expect(expand).toHaveAttribute("aria-expanded", "false");
    await user.click(expand);
    expect(again).not.toHaveClass("w-10");
    expect(
      within(again).getByRole("heading", { name: "Nội dung đang trao đổi" }),
    ).toBeInTheDocument();
    expect(window.localStorage.getItem("stockflow:storefront:chat:panel-collapsed")).toBe("false");
  });
});

describe("the context panel", () => {
  it("lists each document with its current status, the newest first, staff documents hidden", async () => {
    serve();
    renderWithProviders(<ThreadSidePanel conversation={conversation} contractOrders={{}} />);
    const list = await screen.findByRole("list", { name: "Nội dung đang trao đổi" });
    const rows = within(list).getAllByRole("listitem");
    expect(rows.map((row) => row.textContent)).toEqual([
      "Hoá đơnEINV-1Đã phát hành",
      "Đơn hàngSO-1Chờ thanh toán",
      "Hợp đồngHD-1Chờ bạn ký",
      "Báo giáQT-1Chờ bạn phản hồi",
      "Dự án thiết kếThái",
    ]);
    expect(within(list).getByRole("link", { name: "Đơn hàng SO-1" })).toHaveAttribute(
      "href",
      `/account/orders/${ORDER_ID}`,
    );
    expect(list).not.toHaveTextContent("PO-1");
    expect(
      screen.getByRole("link", { name: "Yêu cầu huỷ / trả hàng cho đơn này" }),
    ).toBeInTheDocument();
  });

  it("holds the general conversation's quote request", async () => {
    serve();
    renderWithProviders(
      <ThreadSidePanel
        conversation={conversation}
        contractOrders={{}}
        renderGeneralQuote={() => <p>quote picker</p>}
      />,
    );
    expect(await screen.findByText("quote picker")).toBeInTheDocument();
  });

  it("is folded into one closed row on a phone, opened on demand", async () => {
    serve();
    const user = userEvent.setup();
    renderWithProviders(
      <ThreadContextDisclosure conversation={conversation} contractOrders={{}} />,
    );
    const toggle = screen.getByRole("button", { name: "Nội dung đang trao đổi (5)" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(
      within(screen.getByRole("list", { name: "Nội dung đang trao đổi" })).getAllByRole("listitem"),
    ).toHaveLength(5);
  });
});

describe("contextStatusMeta never invents a status", () => {
  it("shows none for a kind or status the FE has no word for", () => {
    expect(contextStatusMeta({ kind: "DESIGN_PROJECT", status: "ACTIVE" })).toBeNull();
    expect(contextStatusMeta({ kind: "ORDER", status: "CLOSED" })).toBeNull();
    expect(contextStatusMeta({ kind: "QUOTE", status: null })).toBeNull();
    expect(contextStatusMeta({ kind: "EINVOICE", status: "DRAFT" })).toBeNull();
    expect(contextStatusMeta({ kind: "ORDER", status: "SHIPPED" })?.label).toBe("Đang giao hàng");
  });

  it("keeps the BE's order for contexts without a time", () => {
    const rows = contextRowsOf(
      chatConversationDtoSchema.parse(
        conversationJson({
          contexts: [
            { id: "a", kind: "QUOTE", refId: "q-a", label: "QT-A" },
            { id: "b", kind: "QUOTE", refId: "q-b", label: "QT-B" },
          ],
        }),
      ).contexts,
      {},
    );
    expect(rows.map((row) => row.name)).toEqual(["QT-A", "QT-B"]);
  });
});

describe("the inbox, grouped by project", () => {
  it("puts Trao đổi chung first, then each project's conversations, closed ones folded, under its name", async () => {
    serve([
      conversationJson({ id: "g", general: true, project: null, subject: null }),
      conversationJson({ id: "pa1", project: { id: "p-a", name: "PhuongHung" } }),
      conversationJson({ id: "pb1", project: { id: "p-b", name: "Thái" } }),
      conversationJson({ id: "pa2", status: "CLOSED", project: { id: "p-a", name: "PhuongHung" } }),
    ]);
    renderWithProviders(<ChatListScreen />);
    const general = await screen.findByRole("list", { name: "Trao đổi chung" });
    const phuongHung = screen.getByRole("region", { name: "Dự án PhuongHung" });
    const thai = screen.getByRole("region", { name: "Dự án Thái" });
    expect(within(general).getAllByRole("link")).toHaveLength(1);
    expect(
      within(phuongHung)
        .getAllByRole("link")
        .map((link) => link.getAttribute("href")),
    ).toEqual(["/chat/pa1"]);
    await userEvent.setup().click(within(phuongHung).getByRole("button", { name: "Cũ (1)" }));
    expect(
      within(phuongHung)
        .getAllByRole("link")
        .map((link) => link.getAttribute("href")),
    ).toEqual(["/chat/pa1", "/chat/pa2"]);
    expect(within(thai).getAllByRole("link")).toHaveLength(1);
    expect(
      general.compareDocumentPosition(phuongHung) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      phuongHung.compareDocumentPosition(thai) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });
});

describe("the inbox lists projects that have no conversation yet", () => {
  it("after the conversations, each starting one", async () => {
    serve([
      conversationJson({ id: "g", general: true, project: null, subject: null }),
      conversationJson({ id: "pa", project: { id: "p-a", name: "PhuongHung" } }),
    ]);
    renderWithProviders(
      <ChatListScreen
        projects={[
          { id: "p-a", name: "PhuongHung" },
          { id: "p-b", name: "Thái" },
        ]}
      />,
    );
    const start = await screen.findByRole("link", { name: /Dự án Thái/ });
    expect(start).toHaveTextContent("Bắt đầu trao đổi");
    expect(start).toHaveAttribute("href", "/chat/new?kind=DESIGN_PROJECT&id=p-b");
    const links = screen.getAllByRole("link").map((link) => link.textContent ?? "");
    expect(links[0]).toContain("Trao đổi chung");
    expect(links.at(-1)).toContain("Dự án Thái");
    expect(screen.getAllByText("Bắt đầu trao đổi")).toHaveLength(1);
  });

  it("offers no start for a project whose conversations are on another page", async () => {
    const get = serve(
      [conversationJson({ id: "g", general: true, project: null, subject: null })],
      { "p-c": 3 },
    );
    renderWithProviders(<ChatListScreen projects={[{ id: "p-c", name: "Phương" }]} />);
    await screen.findByRole("list", { name: "Trao đổi chung" });
    await waitFor(() =>
      expect(get).toHaveBeenCalledWith(
        "/chat/me/conversations",
        expect.objectContaining({ params: expect.objectContaining({ projectId: "p-c" }) }),
      ),
    );
    expect(screen.queryByText("Bắt đầu trao đổi")).not.toBeInTheDocument();
  });

  it("keeps the conversations when the projects fail, with a retry for that part", async () => {
    serve([conversationJson({ id: "g", general: true, project: null, subject: null })]);
    const retry = vi.fn();
    renderWithProviders(<ChatListScreen onRetryProjects={retry} />);
    await screen.findByRole("list", { name: "Trao đổi chung" });
    await userEvent.setup().click(screen.getByRole("button", { name: "Thử lại" }));
    expect(retry).toHaveBeenCalled();
  });
});

describe("on a phone the header keeps the actions in sight", () => {
  // jsdom has no matchMedia: the hook reads "wide" without one, so the test supplies a narrow screen.
  const narrow = (query: string) =>
    ({
      matches: query === "(max-width: 1023px)",
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }) as unknown as MediaQueryList;
  afterEach(() => {
    Reflect.deleteProperty(window, "matchMedia");
  });

  it("shows the after-sales link and the quote request, the documents folded with their count", async () => {
    window.matchMedia = narrow;
    serve();
    renderWithProviders(
      <ThreadTop
        conversation={conversation}
        contractOrders={{}}
        renderGeneralQuote={() => <p>quote picker</p>}
      />,
    );
    expect(await screen.findByText("quote picker")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Yêu cầu huỷ / trả hàng cho đơn này" })).toBeVisible();
    const toggle = screen.getByRole("button", { name: "Nội dung đang trao đổi (5)" });
    expect(toggle).toHaveAttribute("aria-controls");
    expect(toggle).toHaveAttribute("aria-expanded", "false");
  });

  it("has no folded row when the conversation is about no document", () => {
    serve();
    renderWithProviders(
      <ThreadContextDisclosure
        conversation={chatConversationDtoSchema.parse(conversationJson({ contexts: [] }))}
        contractOrders={{}}
      />,
    );
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
