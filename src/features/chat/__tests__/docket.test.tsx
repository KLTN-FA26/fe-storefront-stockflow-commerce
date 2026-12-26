import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { renderWithProviders } from "@/test/render";

import { Docket } from "../components/docket";
import { TalkHead } from "../components/talk-head";
import { useDocketShown } from "../components/use-docket-shown";
import { contextRowsOf } from "../context-status";
import { chatDealsDtoSchema } from "../deal-schemas";
import { chatConversationDtoSchema } from "../schemas";

import { conversationJson } from "./fixtures";

import type { Ask } from "../asks";
import type { ComponentProps } from "react";

// The owner's 2026-12-04 layout: a compact head, and beside the talk what it is about.

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn(), back: vi.fn() }),
  usePathname: () => "/chat",
}));
vi.mock("../components/project-papers", () => ({ ProjectPapers: () => <p>project papers</p> }));

const ORDER_ID = "0a000000-0000-4000-8000-000000000001";
const context = (kind: string, refId: string, label: string, status: string, day: string) => ({
  id: `${kind}-${refId}`,
  kind,
  refId,
  label,
  status,
  attachedAt: `2026-12-${day}T01:00:00Z`,
});
const CONTEXTS = [
  context("QUOTE", "q-1", "QT-1", "SENT", "01"),
  context("ORDER", ORDER_ID, "SO-1", "PENDING_PAYMENT", "03"),
  context("CONTRACT", "k-1", "HD-1", "SIGNED", "02"),
  context("DESIGN_PROJECT", "p-1", "Thái", "ACTIVE", "04"),
  context("PRODUCTION_ORDER", "po-1", "PO-1", "SENT", "05"),
];
const ask = (fields: Partial<Ask>): Ask => ({
  messageId: "m",
  seq: 1,
  deal: null,
  kind: "QUOTE",
  label: "Trả lời báo giá",
  state: "Chờ trả lời báo giá",
  due: null,
  overdue: false,
  amount: null,
  ...fields,
});
const talk = (overrides: Record<string, unknown> = {}) =>
  chatConversationDtoSchema.parse(
    conversationJson({ general: true, project: null, contexts: CONTEXTS, ...overrides }),
  );

beforeEach(() => {
  // The goods of the order: what the docket calls it by.
  vi.spyOn(api, "get").mockImplementation(async (url: string) => {
    if (url === `/orders/me/${ORDER_ID}`) {
      return { data: { lines: [{ designName: "Ly giấy 12oz logo xanh" }], placedAt: null } };
    }
    throw new Error("offline");
  });
});
afterEach(() => vi.restoreAllMocks());

function renderHead(overrides: Record<string, unknown> = {}, name = "Bộ ly quán Nhà Mình") {
  renderWithProviders(
    <TalkHead
      conversation={talk(overrides)}
      name={name}
      docketShown
      onDocket={vi.fn()}
      onDocketOver={vi.fn()}
    />,
  );
  return screen.getByRole("banner");
}

describe("the head of a talk", () => {
  it("says what it is about and who answers, and names no document however many there are", () => {
    const head = renderHead();
    expect(within(head).getByRole("heading", { level: 1 })).toHaveTextContent(
      "Bộ ly quán Nhà Mình",
    );
    expect(head).toHaveTextContent("Nguyễn Minh, nhân viên kinh doanh");
    expect(head).not.toHaveTextContent(/QT-1|SO-1|HD-1/);
  });

  it("keeps the title to one line, whole in its title attribute", () => {
    const heading = within(renderHead()).getByRole("heading", { level: 1 });
    expect(heading).toHaveClass("truncate");
    expect(heading).toHaveAttribute("title", heading.textContent);
  });

  it("says one thing of the answer: that it is our turn, by when, or that the shift is over", () => {
    const quiet = {
      agentOnline: false,
      withinBusinessHours: null,
      expectedResponseAt: null,
      status: "ACTIVE",
    };
    const says = (overrides: Record<string, unknown>) => {
      const text = renderHead({ ...quiet, ...overrides }).querySelector("p")?.textContent;
      document.body.replaceChildren();
      return text;
    };
    // That it is the customer's turn the paper, the list and the docket say.
    expect(says({ waitingOn: "CUSTOMER", withinBusinessHours: false })).toMatch(/doanh$/);
    expect(says({ waitingOn: "SALES", withinBusinessHours: false })).toMatch(
      /doanhNgoài giờ làm việc, chúng tôi trả lời khi vào ca\.$/,
    );
    expect(says({ waitingOn: "SALES" })).toMatch(/doanhChờ chúng tôi trả lời$/);
    // Not beside a paper that waits for the customer: the list calls the same talk "Chờ Quý khách trả lời".
    expect(
      says({
        waitingOn: "SALES",
        latestStatus: {
          cardKind: "QUOTE",
          status: "SENT",
          messageId: "m-1",
          seq: 1,
          sentAt: "2026-12-24T08:00:00Z",
        },
      }),
    ).toMatch(/doanh$/);
    // That it has ended is said at its foot, with the way on.
    expect(says({ status: "CLOSED" })).toMatch(/nhân viên kinh doanh$/);
  });

  it("says so while nobody is in charge", () => {
    expect(renderHead({ assignedAgentName: null })).toHaveTextContent("Chưa có người phụ trách");
  });
});

function renderDocket(props: Partial<ComponentProps<typeof Docket>> = {}) {
  renderWithProviders(
    <Docket
      conversation={talk()}
      talkName="Trao đổi chung"
      deals={undefined}
      reading={false}
      filter={null}
      onFilter={vi.fn()}
      timeline={[]}
      asks={[]}
      contractOrders={{}}
      onJump={vi.fn()}
      over={false}
      onClose={vi.fn()}
      {...props}
    />,
  );
  return within(screen.getByRole("complementary", { name: "Hồ sơ đơn" }));
}

describe("the docket beside the talk", () => {
  it("shows the order the talk was opened from while no message belongs to a deal", async () => {
    const docket = renderDocket();
    expect(
      await docket.findByRole("heading", { name: "Ly giấy 12oz logo xanh" }),
    ).toBeInTheDocument();
    expect(docket.getByText("Chờ thanh toán")).toBeInTheDocument();
    expect(docket.getByRole("link", { name: /^Mở trang đơn/ })).toHaveAttribute(
      "href",
      `/account/orders/${ORDER_ID}`,
    );
    expect(docket.getByRole("link", { name: "Yêu cầu hủy đơn" })).toHaveAttribute(
      "href",
      `/account/orders/${ORDER_ID}#order-help-heading`,
    );
  });

  it("shows how far the order has come, by the count its list has", async () => {
    const docket = renderDocket();
    await docket.findByRole("heading", { name: "Ly giấy 12oz logo xanh" });
    expect(docket.getByRole("img", { name: "Bước 4 trên 9: Thanh toán" })).toBeInTheDocument();
  });

  it("draws no line for a deal that was called off: a full one would read as finished", async () => {
    const contexts = [context("ORDER", ORDER_ID, "SO-1", "CANCELLED", "03")];
    const docket = renderDocket({ conversation: talk({ contexts }) });
    expect(await docket.findByText("Đã hủy")).toBeInTheDocument();
    expect(docket.queryByRole("img", { name: /bước/i })).not.toBeInTheDocument();
  });

  it("names the documents the deal does not hold, the newest first, never one of our own", async () => {
    const docket = renderDocket({ contractOrders: { "k-1": ORDER_ID } });
    await docket.findByRole("heading", { name: "Ly giấy 12oz logo xanh" });
    const names = docket
      .getAllByRole("link")
      .map((link) => link.textContent)
      .filter((name) => name?.includes(":"));
    expect(names).toEqual(["Dự án thiết kế: Thái", "Hợp đồng: HD-1", "Báo giá: QT-1"]);
    expect(screen.queryByText(/PO-1/)).not.toBeInTheDocument();
  });

  it("puts what the customer has to do next on one button, which leads to the paper", async () => {
    const onJump = vi.fn();
    const deals = chatDealsDtoSchema.parse({
      conversationId: "c",
      deals: [
        { key: "a", quote: { id: "q-1", number: "QT-1", status: "CONVERTED" }, lastSeq: 9 },
        { key: "b", quote: { id: "q-2", number: "QT-2", status: "SENT" }, lastSeq: 4 },
      ],
    });
    const docket = renderDocket({
      deals,
      asks: [
        ask({ messageId: "m-4", seq: 4, deal: "b", due: "2030-12-28T05:00:00Z" }),
        ask({
          messageId: "m-9",
          seq: 9,
          deal: "a",
          label: "Chuyển khoản đợt 2",
          amount: "1.000 ₫",
        }),
      ],
      onJump,
    });
    // Not the deal spoken of last: the one that waits.
    expect(docket.getByRole("link", { name: /^Mở báo giá/ })).toHaveAttribute(
      "href",
      "/account/quotes/q-2",
    );
    await userEvent.setup().click(docket.getByRole("button", { name: "Trả lời báo giá" }));
    expect(onJump).toHaveBeenCalledWith({ id: "m-4", seq: 4 });
    expect(docket.getByText("Chờ trả lời báo giá")).toBeInTheDocument();
    expect(docket.getByText("Hạn 28/12/2030")).toBeInTheDocument();
    // What else waits is one line, and leads to its own paper.
    const more = within(docket.getByRole("region", { name: "Việc khác đang chờ Quý khách" }));
    await userEvent.setup().click(more.getByRole("button", { name: /Chuyển khoản đợt 2, 1\.000/ }));
    expect(onJump).toHaveBeenLastCalledWith({ id: "m-9", seq: 9 });
  });

  it("without any deal says what may be sent here, and opens the file picker of the talk", async () => {
    const onFile = vi.fn();
    const docket = renderDocket({
      conversation: talk({ contexts: [] }),
      onFile,
      renderGeneralQuote: () => <p>quote picker</p>,
    });
    expect(
      docket.getByRole("heading", { name: "Quý khách có thể gửi ngay tại đây" }),
    ).toBeVisible();
    await userEvent.setup().click(docket.getByRole("button", { name: "Tệp in hoặc ảnh mẫu" }));
    expect(onFile).toHaveBeenCalledOnce();
    expect(docket.queryByRole("link", { name: /hủy đơn|trả hàng/ })).not.toBeInTheDocument();
  });

  it("where nothing can be written offers no file", () => {
    const docket = renderDocket({ conversation: talk({ contexts: [] }) });
    expect(docket.queryByRole("button", { name: "Tệp in hoặc ảnh mẫu" })).not.toBeInTheDocument();
    expect(docket.getByRole("link", { name: "Chọn sản phẩm để in" })).toBeInTheDocument();
  });

  it("is a sheet still being filled in while the deals are read", () => {
    const docket = renderDocket({ reading: true });
    expect(docket.getByRole("status", { name: "Đang tải hồ sơ đơn" })).toBeInTheDocument();
  });

  it("of a project's talk holds the papers of the whole project and what the page may do for it", async () => {
    const docket = renderDocket({
      conversation: talk({ project: { id: "p-1", name: "Thái" }, general: false }),
      renderProjectActions: (projectId, conversationId) => (
        <p>
          quote of {projectId} in {conversationId.slice(0, 4)}
        </p>
      ),
    });
    expect(docket.getByText("project papers")).toBeInTheDocument();
    expect(docket.getByText("quote of p-1 in 1111")).toBeInTheDocument();
  });
});

describe("the documents a talk is attached to", () => {
  it("keep the BE's order where it sends no time", () => {
    const rows = contextRowsOf(
      talk({
        contexts: [
          { id: "a", kind: "QUOTE", refId: "q-a", label: "QT-A" },
          { id: "b", kind: "QUOTE", refId: "q-b", label: "QT-B" },
        ],
      }).contexts,
      {},
    );
    expect(rows.map((row) => row.name)).toEqual(["QT-A", "QT-B"]);
  });
});

describe("putting the docket away", () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => window.localStorage.clear());

  function Switch() {
    const [shown, setShown] = useDocketShown();
    return <button onClick={() => setShown(!shown)}>{shown ? "there" : "away"}</button>;
  }

  it("lasts: the next page opens without it, until it is asked for again", async () => {
    const user = userEvent.setup();
    const first = renderWithProviders(<Switch />);
    await user.click(screen.getByRole("button", { name: "there" }));
    expect(screen.getByRole("button")).toHaveTextContent("away");
    first.unmount();

    renderWithProviders(<Switch />);
    await waitFor(() => expect(screen.getByRole("button")).toHaveTextContent("away"));
    await user.click(screen.getByRole("button"));
    expect(screen.getByRole("button")).toHaveTextContent("there");
  });
});
