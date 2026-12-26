import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { renderWithProviders } from "@/test/render";

import { DesignTile } from "../components/design-tile";
import { design, returnedDto } from "./fixtures";
import { quoteRequest, requestLine } from "./project-fixtures";

import type { DesignQuote } from "../components/design-quote";
import type { Design } from "../types";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

// Each design of a project is told by itself: where it stands, and the one thing to do about it. Its quotes are followed
// among the orders, so of them it says one small line and leads there.

const PROJECT = "7c1f0a00-0000-4000-8000-000000000005";
const REQUEST = "9a000000-0000-4000-8000-000000000001";
const QUOTE = "5a1e0000-0000-4000-8000-000000000001";
const NAME = "Ly giấy logo quán";
const approved = design({ status: "APPROVED" });
const request = quoteRequest({ lines: [requestLine(approved)] });
const quoted: DesignQuote = { kind: "quoted", quote: { id: QUOTE, number: "QT-20261126-0001" } };

function show(
  held: Design,
  over: Partial<
    Pick<Parameters<typeof DesignTile>[0], "quote" | "states" | "onAsk" | "asksMore">
  > = {},
) {
  const onAsk = vi.fn();
  renderWithProviders(
    <DesignTile
      design={held}
      projectId={PROJECT}
      open
      quote={{ kind: "free", before: false }}
      states={undefined}
      onAsk={onAsk}
      onDelete={vi.fn()}
      {...over}
    />,
  );
  return onAsk;
}

/** The step of the tile, a link or a button; its name says of which design it is. */
const steps = () =>
  [...screen.queryAllByRole("link"), ...screen.queryAllByRole("button")]
    .map((element) => element.getAttribute("aria-label") ?? "")
    .filter((name) => name.endsWith(`: ${NAME}`));
const step = (label: string) => screen.getByRole("link", { name: `${label}: ${NAME}` });

describe("a design of a project: where it stands and its one step", () => {
  it("goes on with a draft in the design tool", () => {
    show(design());
    expect(screen.getByText("Bản nháp")).toBeInTheDocument();
    expect(steps()).toHaveLength(1);
    expect(step("Thiết kế tiếp")).toHaveAttribute("href", `/design/${design().id}`);
  });

  it("mends one that was sent back, with the reason it was", () => {
    show(design(returnedDto()));
    expect(screen.getByText("Cần sửa")).toBeInTheDocument();
    expect(screen.getByText("Logo bị mờ, hãy dùng ảnh rõ hơn")).toBeInTheDocument();
    expect(steps()).toHaveLength(1);
    expect(step("Sửa bản này")).toHaveAttribute("href", `/design/${design().id}`);
  });

  it("asks nothing of the customer while it is reviewed", () => {
    show(design({ status: "PENDING_REVIEW", submittedAt: "2026-11-03T08:00:00Z" }));
    expect(screen.getByText("Đang duyệt kỹ thuật")).toBeInTheDocument();
    expect(steps()).toEqual([]);
    expect(screen.getByText(/^Gửi 03\/11\/2026/)).toBeInTheDocument();
  });

  it("asks a quote for the approved one it belongs to", async () => {
    const onAsk = show(approved);
    expect(screen.getByText("Đã duyệt")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: `Xin báo giá: ${NAME}` }));
    expect(onAsk).toHaveBeenCalledOnce();
  });

  it("asks again for one whose quote is over", () => {
    show(approved, { quote: { kind: "free", before: true } });
    expect(steps()).toEqual([`Xin báo giá lại: ${NAME}`]);
  });

  it("offers no ask to an account that may not, nor while its quotes are not read", () => {
    show(approved, { onAsk: null });
    expect(steps()).toEqual([]);
  });

  it.each([undefined, null])("offers nothing of a quote that is not known (%s)", (quote) => {
    show(approved, { quote });
    expect(screen.getByText("Đã duyệt")).toBeInTheDocument();
    expect(steps()).toEqual([]);
  });

  it.each([
    ["asked", /^Đang chờ báo giá, gửi yêu cầu ngày 26\/11\/2026$/],
    ["merging", /gửi yêu cầu ngày 26\/11\/2026$/],
    ["drafting", /^Đang soạn báo giá, gửi yêu cầu ngày 26\/11\/2026$/],
  ] as const)("stays approved while it is %s, and leads to the request", (kind, print) => {
    show(approved, { quote: { kind, request } });
    expect(screen.getByText("Đã duyệt")).toBeInTheDocument();
    expect(screen.getByText(print)).toBeInTheDocument();
    expect(steps()).toHaveLength(1);
    // Its page is among the orders, not on this one.
    expect(step("Xem yêu cầu")).toHaveAttribute(
      "href",
      `/account/quotes/requests/${PROJECT}/${REQUEST}`,
    );
  });

  it("only says so while a quote we began ourselves is drafted: no request to lead to", () => {
    show(approved, { quote: { kind: "drafting", request: null } });
    expect(screen.getByText("Đang soạn báo giá")).toBeInTheDocument();
    expect(steps()).toEqual([]);
  });

  it("asks one more quote from its menu while it is on one, where that can be asked", async () => {
    const user = userEvent.setup();
    const onAsk = show(approved, { quote: { kind: "drafting", request }, asksMore: true });
    await user.click(screen.getByRole("button", { name: `Thao tác khác với ${NAME}` }));
    await user.click(await screen.findByRole("menuitem", { name: `Xin thêm báo giá: ${NAME}` }));
    expect(onAsk).toHaveBeenCalledOnce();
  });

  it("keeps that out of the menu otherwise: the step asks, or it cannot be asked", async () => {
    show(approved);
    await userEvent.click(screen.getByRole("button", { name: `Thao tác khác với ${NAME}` }));
    expect(await screen.findByRole("menuitem", { name: `Tạo bản sửa ${NAME}` })).toBeVisible();
    expect(screen.queryByRole("menuitem", { name: /^Xin thêm báo giá/ })).toBeNull();
  });

  it("leads to its quote, which is answered there, and says until when", () => {
    const states = new Map([
      [QUOTE, { label: "Chờ Quý khách trả lời", waits: true, until: "07/01/2027" }],
    ]);
    show(approved, { quote: quoted, states });
    expect(step("Xem báo giá")).toHaveAttribute("href", `/account/quotes/${QUOTE}`);
    expect(
      screen.getByText("Báo giá QT-20261126-0001 chờ Quý khách trả lời, hiệu lực đến 07/01/2027"),
    ).toBeInTheDocument();
  });

  it("says how a quote stands that waits for no one, and only that there is one where that cannot be read", () => {
    show(approved, {
      quote: quoted,
      states: new Map([[QUOTE, { label: "Đã chấp nhận", waits: false, until: null }]]),
    });
    expect(screen.getByText("Báo giá QT-20261126-0001, đã chấp nhận")).toBeInTheDocument();
  });

  it("holds the way to a quote back until it is known whether it waits for an answer", () => {
    show(approved, { quote: quoted, states: "reading" });
    expect(steps()).toEqual([]);
    expect(screen.getByText("Báo giá QT-20261126-0001")).toBeInTheDocument();
  });
});
