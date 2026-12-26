import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  addDesignToProject,
  addProjectQuoteLines,
  createProject,
} from "@/features/product-design/api";
import {
  designBackend,
  type DesignBackend,
} from "@/features/product-design/__tests__/design-backend";
import { bePage, beQuoteRow } from "@/features/quote/__tests__/fixtures";
import { registerMockRoute } from "@/lib/api/mock-adapter";
import { MOCK_DESIGN_IDS } from "@/lib/api/mock-fixtures/design-seed";
import { MOCK_CUSTOMER_PERMISSIONS } from "@/lib/api/mock-my-permissions";
import { PERM } from "@/lib/auth/permission-codes";
import { settle } from "@/test/fake-backend";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { QuotesAndRequests } from "../quotes-and-requests";

// What was asked for and has no quote yet is followed where its quote will be (owner, 27/12/2026): at the head of the
// quotes, and no longer in the project its designs are drawn in. What we closed without one is found after them.

const { approved, returned } = MOCK_DESIGN_IDS;
const WAIT = { timeout: 5000 } as const;
vi.setConfig({ testTimeout: 20_000 });

const ok = (data: unknown) => ({ status: 200, headers: {}, data: { success: true, data } });
const quotes = (rows: unknown[]) => registerMockRoute("GET", "/quotes", () => ok(bePage(rows)));

let backend: DesignBackend;
beforeEach(async () => {
  signIn();
  backend = await designBackend();
  quotes([beQuoteRow]);
});
afterEach(() => {
  vi.restoreAllMocks();
  signOut();
});

/** A project that asked a quote for one design. */
async function asked(name: string, designId: string) {
  const { id } = await createProject({ name });
  await addDesignToProject(id, designId);
  const { request } = await addProjectQuoteLines(id, { lines: [{ designId, cartons: 10 }] });
  return request;
}

const show = async (searchParams = "") => {
  backend.get.mockClear();
  renderWithProviders(<QuotesAndRequests />, { searchParams });
  await screen.findAllByRole("link", { name: /Xem (báo giá|yêu cầu)/ }, WAIT);
};
const ways = () =>
  within(screen.getByRole("region", { name: "Danh sách báo giá" }))
    .getAllByRole("link", { name: /Xem (báo giá|yêu cầu)/ })
    .map((link) => link.getAttribute("href"));
const requestPage = ({ projectId, id }: { projectId: string; id: string }) =>
  `/account/quotes/requests/${projectId}/${id}`;
const quotePage = `/account/quotes/${beQuoteRow.id}`;
const refused = {
  status: 400,
  headers: {},
  data: { success: false, errorCode: "BAD_REQUEST", message: "x" },
};

describe("the quotes, and what was asked for and has none yet", () => {
  it("heads the list with the requests, the newest first, each leading to its own page", async () => {
    const older = await asked("Bộ ly quán Hoa", approved);
    const newer = await asked("Bộ ly quán Lan", returned);
    await show();
    expect(ways()).toEqual([requestPage(newer), requestPage(older), quotePage]);
    const row = within(
      screen
        .getByRole("link", { name: new RegExp(`^${older.lines[0]!.designName}`) })
        .closest("li")!,
    );
    expect(row.getByText("Đang chờ báo giá")).toBeInTheDocument();
    expect(row.getByText(/Dự án: Bộ ly quán Hoa$/)).toBeInTheDocument();
  });

  it("says which of them waits for the customer: a design was sent back", async () => {
    await asked("Bộ ly quán Lan", returned);
    await show();
    expect(screen.getByText("Quý khách sửa lại 1 bản")).toBeInTheDocument();
  });

  it("keeps one whose quote is being written, and leaves it to the quote once that is there", async () => {
    const request = await asked("Bộ ly quán Hoa", approved);
    settle(await backend.store.simulateQuoteProjectRequest(request.id));
    await show();
    expect(ways()).toEqual([requestPage(request), quotePage]);
    expect(screen.getByText("Đang soạn báo giá")).toBeInTheDocument();
  });

  /** The requests of every project read as this one, closed. */
  const closes = (request: Awaited<ReturnType<typeof asked>>, over: Record<string, unknown>) =>
    registerMockRoute("GET", "/design-projects/:id/quote-requests", () =>
      ok([{ ...request, status: "CLOSED", ...over }]),
    );
  const CLOSED = "Yêu cầu đã đóng, không có báo giá";

  it.each([
    ["answered by a quote", { closedOutcome: "QUOTED", quoteId: beQuoteRow.id }],
    ["taken back by the customer", { closedOutcome: null }],
  ])("lists none that was %s", async (_, over) => {
    closes(await asked("Bộ ly quán Hoa", approved), over);
    await show();
    expect(ways()).toEqual([quotePage]);
    expect(screen.queryByRole("region", { name: CLOSED })).toBeNull();
  });

  it("keeps one we closed without a quote after them all, with the reason", async () => {
    const request = await asked("Bộ ly quán Hoa", approved);
    closes(request, { closedOutcome: "CLOSED_BY_STAFF", closeReason: "Hết phôi ly 12oz" });
    await show();
    expect(ways()).toEqual([quotePage]);
    const after = within(await screen.findByRole("region", { name: CLOSED }, WAIT));
    expect(after.getByRole("link", { name: /Xem yêu cầu/ })).toHaveAttribute(
      "href",
      requestPage(request),
    );
    expect(after.getByText("Lý do: Hết phôi ly 12oz")).toBeInTheDocument();
    // It has no state of a quote.
    await userEvent.click(screen.getByRole("button", { name: /Chờ Quý khách/ }));
    await waitFor(() => expect(screen.queryByRole("region", { name: CLOSED })).toBeNull(), WAIT);
  });

  it("finds it where the notice of a merge turned down leads: among the quotes of its project", async () => {
    quotes([]);
    const request = await asked("Bộ ly quán Hoa", approved);
    const at = "2026-12-10T03:00:00Z";
    closes(request, {
      closedOutcome: null,
      closedAt: at,
      merge: {
        quoteId: beQuoteRow.id,
        state: "DECLINED",
        declineReason: "Báo giá đã chốt",
        decidedAt: at,
      },
    });
    await show(`?projectId=${request.projectId}`);
    expect(await screen.findByText("Lý do: Báo giá đã chốt", undefined, WAIT)).toBeInTheDocument();
    expect(screen.queryByText("Không có báo giá nào ở mục này")).toBeNull();
  });

  it("does not hold the quotes back for requests that are long in coming", async () => {
    const request = await asked("Bộ ly quán Hoa", approved);
    let answer = () => {};
    const slow = new Promise<void>((resolve) => (answer = resolve));
    registerMockRoute("GET", "/design-projects/:id/quote-requests", async () => {
      await slow;
      return ok([request]);
    });
    renderWithProviders(<QuotesAndRequests />);
    const placeholder = { name: "Đang tải các yêu cầu báo giá" };
    expect(await screen.findByRole("status", placeholder, WAIT)).toBeInTheDocument();
    expect(ways()).toEqual([quotePage]);
    answer();
    await waitFor(() => expect(ways()).toEqual([requestPage(request), quotePage]), WAIT);
    expect(screen.queryByRole("status", placeholder)).toBeNull();
  });

  it("shows the requests though the quotes cannot be read", async () => {
    const request = await asked("Bộ ly quán Hoa", approved);
    registerMockRoute("GET", "/quotes", () => refused);
    await show();
    expect(ways()).toEqual([requestPage(request)]);
    expect(screen.getByText("Chưa tải được danh sách báo giá")).toBeInTheDocument();
  });

  it("shows those of one project alone, and none among the quotes of one state", async () => {
    const mine = await asked("Bộ ly quán Hoa", approved);
    await asked("Bộ ly quán Lan", returned);
    await show(`?projectId=${mine.projectId}`);
    expect(ways()).toEqual([requestPage(mine), quotePage]);
    await userEvent.click(screen.getByRole("button", { name: /Chờ Quý khách/ }));
    await waitFor(() => expect(ways()).toEqual([quotePage]), WAIT);
  });

  it("does not tell a customer who has asked that there is nothing", async () => {
    quotes([]);
    const request = await asked("Bộ ly quán Hoa", approved);
    await show();
    expect(ways()).toEqual([requestPage(request)]);
    expect(screen.queryByText(/chưa có báo giá nào/)).toBeNull();
  });

  it("still lists the quotes when the requests cannot be read, says so, and tries again", async () => {
    const request = await asked("Bộ ly quán Hoa", approved);
    registerMockRoute("GET", "/design-projects/:id/quote-requests", () => refused);
    await show();
    expect(ways()).toEqual([quotePage]);
    expect(screen.getByText("Chưa tải được các yêu cầu đang chờ báo giá")).toBeInTheDocument();
    registerMockRoute("GET", "/design-projects/:id/quote-requests", () => ok([request]));
    await userEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    await waitFor(() => expect(ways()).toEqual([requestPage(request), quotePage]), WAIT);
  });

  it("offers no way back to all the quotes from all of them, there being none", async () => {
    quotes([]);
    await asked("Bộ ly quán Hoa", approved);
    registerMockRoute("GET", "/design-projects/:id/quote-requests", () => refused);
    renderWithProviders(<QuotesAndRequests />);
    expect(
      await screen.findByText("Quý khách chưa có báo giá nào", undefined, WAIT),
    ).toBeInTheDocument();
    expect(screen.getByText("Chưa tải được các yêu cầu đang chờ báo giá")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Xem tất cả báo giá" })).toBeNull();
  });

  it("reads the requests of no project that holds no design, nor of any without the right to", async () => {
    const { projectId } = await asked("Bộ ly quán Hoa", approved);
    const empty = await createProject({ name: "Chưa vẽ gì" });
    const read = () =>
      backend.get.mock.calls
        .map(([url]) => String(url))
        .filter((url) => url.endsWith("/quote-requests"));
    await show();
    expect(read()).toEqual([`/design-projects/${projectId}/quote-requests`]);
    expect(read().join()).not.toContain(empty.id);
  });

  it("asks for no project of an account that may not see designs", async () => {
    await asked("Bộ ly quán Hoa", approved);
    registerMockRoute("GET", "/identity/me/permissions", () =>
      ok({
        roles: ["CUSTOMER"],
        permissions: MOCK_CUSTOMER_PERMISSIONS.filter((code) => code !== PERM.designsRead),
        dataScope: "OWN",
      }),
    );
    await show();
    await waitFor(() => expect(ways()).toEqual([quotePage]), WAIT);
  });
});
