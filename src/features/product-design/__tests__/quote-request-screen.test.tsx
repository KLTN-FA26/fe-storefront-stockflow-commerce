import { QueryClient } from "@tanstack/react-query";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { registerMockRoute } from "@/lib/api/mock-adapter";
import { MOCK_DESIGN_IDS } from "@/lib/api/mock-fixtures/design-seed";
import { formatDate } from "@/lib/format/date";
import { settle } from "@/test/fake-backend";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import {
  addDesignToProject,
  addProjectQuoteLines,
  archiveProject,
  createProject,
  getProject,
  listProjectQuoteRequests,
} from "../api";
import { QuoteRequestScreen } from "../components/quote-request-screen";
import { projectKeys } from "../project-queries";
import { designBackend, type DesignBackend } from "./design-backend";

// A quote request has a page of its own among the customer's orders (owner, 27/12/2026): what was asked, how far it is,
// and what may still be done with it (docs 12 §4.11, BE PR #560; an edit goes through `quote-requests` with the
// request's `requestId` and `version`), until its quote takes its place.

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => nav }));

const { returned, approved } = MOCK_DESIGN_IDS;
// Several mock round trips (~0.2 s each) per test: room for a loaded parallel run.
vi.setConfig({ testTimeout: 15_000 });

const DEFAULT_ADDRESS_ID = "6f1c2a3b-4d5e-4f60-8a71-0b2c3d4e5f60";
const QUOTE_ID = "5a1e0000-0000-4000-8000-000000000001";
const NAME = "Bộ ly quán Nhà Mình";
const FIRST_READ = { timeout: 3000 } as const;

let backend: DesignBackend;
beforeEach(async () => {
  nav.push.mockReset();
  nav.replace.mockReset();
  signIn();
  backend = await designBackend();
});
afterEach(() => {
  vi.restoreAllMocks();
  signOut();
});

type Cartons = Record<string, number>;
const linesOf = (cartons: Cartons) =>
  Object.entries(cartons).map(([designId, count]) => ({ designId, cartons: count }));

/** A project that asked for so many cartons of each design; its request is open. */
async function asked(cartons: Cartons, over = {}) {
  const { id } = await createProject({ name: NAME });
  for (const designId of Object.keys(cartons)) await addDesignToProject(id, designId);
  const { request } = await addProjectQuoteLines(id, { lines: linesOf(cartons), ...over });
  return request;
}
type Asked = Awaited<ReturnType<typeof asked>>;

/** The request as the BE lists it from now on. */
const answerWith = (request: Asked, over: Record<string, unknown>) =>
  registerMockRoute("GET", "/design-projects/:id/quote-requests", () => ({
    status: 200,
    headers: {},
    data: { success: true, data: [{ ...request, ...over }] },
  }));

/** The next reads of the project's requests fail while `failing()` says so; every other read goes through. */
function failQuoteReads(failing: () => boolean) {
  backend.get.mockRestore();
  const real = api.get.bind(api);
  backend.get = vi
    .spyOn(api, "get")
    .mockImplementation((url, ...rest) =>
      String(url).endsWith("/quote-requests") && failing()
        ? Promise.reject(new ApiError(400, "BAD_REQUEST", "x"))
        : real(url, ...rest),
    );
}

const show = ({ id, projectId }: Pick<Asked, "id" | "projectId">, client?: QueryClient) => {
  backend.post.mockClear();
  return renderWithProviders(
    <QuoteRequestScreen
      projectId={projectId}
      requestId={id}
      renderProgress={({ id: requestId }) => <p>Tiến độ {requestId}</p>}
    />,
    client ? { client } : {},
  );
};
const EDIT = "Sửa yêu cầu";
const WITHDRAW = "Rút yêu cầu";
const button = (name: string) => screen.findByRole("button", { name }, FIRST_READ);
const lines = () =>
  screen.findByRole("list", { name: "Các bản trong yêu cầu" }, FIRST_READ).then(within);

async function openEdit(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await button(EDIT));
  const dialog = await screen.findByRole("dialog", { name: EDIT });
  await within(dialog).findAllByRole("checkbox", undefined, FIRST_READ);
  return dialog;
}
const cartonsOf = (dialog: HTMLElement) => within(dialog).getByLabelText(/^Số thùng của /);

/**
 * An edit restates the whole request (BE request()): it never asks "Đổi / Cộng / Riêng" for the
 * request's own lines, changed or not, and goes out on the first click.
 */
async function submitEdit(user: ReturnType<typeof userEvent.setup>, dialog: HTMLElement) {
  const edits = () =>
    backend.post.mock.calls.filter(([url]) => String(url).endsWith("/quote-requests")).length;
  const before = edits();
  await user.click(within(dialog).getByRole("button", { name: "Cập nhật yêu cầu" }));
  await waitFor(() => expect(edits()).toBe(before + 1), FIRST_READ);
  expect(within(dialog).queryAllByRole("radio")).toHaveLength(0);
}

describe("the page of a quote request", () => {
  it("tells what was asked, where it stands, how far it is, and when and where to it is wanted", async () => {
    const year = new Date().getFullYear() + 1;
    const [first, last] = [`${year}-11-20`, `${year}-12-20`];
    const request = await asked({ [approved]: 40 }, { desiredDeliveryDates: [first, last] });
    show(request);
    const [line] = request.lines;
    expect(
      await screen.findByRole("heading", { level: 1, name: line!.designName }, FIRST_READ),
    ).toBeInTheDocument();
    expect(screen.getByText("Đang chờ báo giá")).toBeInTheDocument();
    expect(screen.getByText(/^Báo giá sẽ hiện tại trang này/)).toBeInTheDocument();
    expect(screen.getByText(`Tiến độ ${request.id}`)).toBeInTheDocument();
    expect((await lines()).getByText("40 thùng")).toBeInTheDocument();
    expect(screen.getByText(`Đợt 1: ${formatDate(first)}`)).toBeInTheDocument();
    expect(screen.getByText(`Đợt 2: ${formatDate(last)}`)).toBeInTheDocument();
    expect(screen.getByText(/12 Nguyễn Huệ/)).toBeInTheDocument();
    // Its designs are one step away, and so is the list it is found in.
    expect(screen.getByRole("link", { name: NAME })).toHaveAttribute(
      "href",
      `/design/projects/${request.projectId}`,
    );
    expect(screen.getByRole("link", { name: "Báo giá" })).toHaveAttribute(
      "href",
      "/account/quotes",
    );
  });

  it("sends the customer to mend the design that holds the quote up, with the reason", async () => {
    const request = await asked({ [approved]: 10, [returned]: 4 });
    show(request);
    const list = await lines();
    expect(screen.getByText(/^Quý khách sửa lại 1 bản\./)).toBeInTheDocument();
    const held = request.lines.find(({ designId }) => designId === returned)!;
    expect(list.getByText("Cần sửa")).toBeInTheDocument();
    expect(list.getByRole("link", { name: `Sửa bản này: ${held.designName}` })).toHaveAttribute(
      "href",
      `/design/${returned}`,
    );
  });

  it("makes way for its quote as soon as there is one, and Back does not lead here again", async () => {
    const request = await asked({ [approved]: 10 });
    answerWith(request, {
      status: "CLOSED",
      closedOutcome: "QUOTED",
      quoteId: QUOTE_ID,
      quoteNumber: "QT-20261126-0001",
    });
    show(request);
    await waitFor(
      () => expect(nav.replace).toHaveBeenCalledWith(`/account/quotes/${QUOTE_ID}`),
      FIRST_READ,
    );
    expect(nav.push).not.toHaveBeenCalled();
    expect(screen.queryByRole("heading", { level: 1 })).toBeNull();
  });

  it("keeps saying how far it is while the quote is being written, and lets nothing be changed", async () => {
    const request = await asked({ [approved]: 10 });
    settle(await backend.store.simulateQuoteProjectRequest(request.id));
    show(request);
    expect(await screen.findByText("Đang soạn báo giá", undefined, FIRST_READ)).toBeInTheDocument();
    // Beginning its quote closed it: no end to tell the customer of.
    expect(screen.queryByText(/đóng ngày/)).toBeNull();
    expect(screen.getByText(`Tiến độ ${request.id}`)).toBeInTheDocument();
    for (const name of [EDIT, WITHDRAW]) expect(screen.queryByRole("button", { name })).toBeNull();
    expect(nav.replace).not.toHaveBeenCalled();
  });

  it("waits with the quote it asked to join: led to there, not changed here", async () => {
    const request = await asked({ [approved]: 10 });
    answerWith(request, {
      merge: { quoteId: QUOTE_ID, quoteNumber: "QT-20261126-0001", state: "PENDING" },
    });
    show(request);
    expect(
      await screen.findByRole("link", { name: "Xem báo giá QT-20261126-0001" }, FIRST_READ),
    ).toHaveAttribute("href", `/account/quotes/${QUOTE_ID}`);
    expect(
      screen.getByText("Quý khách xin thêm các bản này vào báo giá QT-20261126-0001."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: EDIT })).toBeNull();
    expect(screen.getByRole("heading", { name: "Gộp vào báo giá" })).toBeInTheDocument();
  });

  it.each([
    ["turned down", "DECLINED"],
    ["taken back", "WITHDRAWN"],
  ])("goes on as a request of its own once joining a quote was %s", async (_, state) => {
    const request = await asked({ [approved]: 10 });
    answerWith(request, {
      merge: { quoteId: QUOTE_ID, quoteNumber: "QT-1", state, declineReason: "Báo giá đã chốt" },
    });
    show(request);
    expect(await screen.findByRole("heading", { name: "Giao hàng" }, FIRST_READ)).toBeVisible();
    expect(screen.getByText(/12 Nguyễn Huệ/)).toBeInTheDocument();
    expect(await button(EDIT)).toBeInTheDocument();
  });

  it("tells why we closed one without a quote, what it had asked for, and how to ask anew", async () => {
    const request = await asked({ [approved]: 1500 });
    answerWith(request, {
      status: "CLOSED",
      closedOutcome: "CLOSED_BY_STAFF",
      closeReason: "Hết giấy nền",
      closedAt: "2026-12-10T03:00:00Z",
    });
    show(request);
    expect(await screen.findByText("Lý do: Hết giấy nền", undefined, FIRST_READ)).toBeVisible();
    expect(screen.getByText(/đóng ngày 10\/12\/2026$/)).toBeInTheDocument();
    expect((await lines()).getByText("1.500 thùng")).toBeInTheDocument();
    // It goes no further: no steps, nothing to change.
    expect(screen.queryByText(/^Tiến độ/)).toBeNull();
    expect(screen.queryByRole("button", { name: EDIT })).toBeNull();
    expect(screen.getByRole("link", { name: "Gửi yêu cầu mới" })).toHaveAttribute(
      "href",
      `/design/projects/${request.projectId}?ask=quote`,
    );
  });

  it("does not offer to ask anew where the project has no approved design left", async () => {
    const request = await asked({ [approved]: 10 });
    answerWith(request, { status: "CLOSED", closedOutcome: "CLOSED_BY_STAFF" });
    backend.get.mockRestore();
    const real = api.get.bind(api);
    backend.get = vi.spyOn(api, "get").mockImplementation(async (url, ...rest) => {
      const answer = await real(url, ...rest);
      if (url !== `/design-projects/${request.projectId}`) return answer;
      return { ...answer, data: { ...(answer.data as object), designs: [] } };
    });
    show(request);
    expect(
      await screen.findByText("Yêu cầu này đóng mà không có báo giá.", undefined, FIRST_READ),
    ).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Gửi yêu cầu mới" })).toBeNull();
  });

  it("offers to read the designs again where they could not be: without them it cannot be changed", async () => {
    const request = await asked({ [approved]: 10 });
    backend.get.mockRestore();
    const real = api.get.bind(api);
    let failing = true;
    backend.get = vi
      .spyOn(api, "get")
      .mockImplementation((url, ...rest) =>
        url === `/design-projects/${request.projectId}` && failing
          ? Promise.reject(new ApiError(400, "BAD_REQUEST", "x"))
          : real(url, ...rest),
      );
    show(request);
    expect(
      await screen.findByText("Chưa tải được các bản thiết kế", undefined, FIRST_READ),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: EDIT })).toBeNull();
    failing = false;
    await userEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(await button(EDIT)).toBeInTheDocument();
    expect(screen.queryByText("Chưa tải được các bản thiết kế")).toBeNull();
  });

  it("reads the list again before it says there is no such request: it may be older than the request", async () => {
    const request = await asked({ [approved]: 10 });
    const client = new QueryClient();
    client.setQueryData(projectKeys.quoteRequests(request.projectId), []);
    show(request, client);
    expect(screen.queryByText("Không tìm thấy yêu cầu báo giá")).toBeNull();
    expect((await lines()).getByText("10 thùng")).toBeInTheDocument();
  });

  it("says so for an address that names no request of the customer", async () => {
    const request = await asked({ [approved]: 10 });
    show({ ...request, id: "7d51f000-0000-4000-8000-00000000ffff" });
    expect(
      await screen.findByText("Không tìm thấy yêu cầu báo giá", undefined, FIRST_READ),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Xem các báo giá" })).toHaveAttribute(
      "href",
      "/account/quotes",
    );
  });

  it("asks the server nothing for an address that is none", () => {
    show({ projectId: "x", id: "y" });
    expect(screen.getByText("Không tìm thấy yêu cầu báo giá")).toBeInTheDocument();
    expect(backend.get.mock.calls.filter(([url]) => /design-projects/.test(String(url)))).toEqual(
      [],
    );
  });

  it("offers another try when it cannot be read", async () => {
    const request = await asked({ [approved]: 10 });
    let failing = true;
    failQuoteReads(() => failing);
    show(request);
    expect(
      await screen.findByText("Chưa mở được yêu cầu này", undefined, FIRST_READ),
    ).toBeVisible();
    failing = false;
    await userEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect((await lines()).getByText("10 thùng")).toBeInTheDocument();
  });
});

describe("changing a request", () => {
  it("goes through quote-requests with its requestId and version", async () => {
    const user = userEvent.setup();
    const request = await asked({ [approved]: 10, [returned]: 4 });
    show(request);
    const dialog = await openEdit(user);
    expect(within(dialog).getAllByRole("listitem")).toHaveLength(2);
    // The unapproved line starts unchosen and locked.
    const held = request.lines.find(({ designId }) => designId === returned)!;
    const box = within(dialog).getByRole("checkbox", { name: new RegExp(`^${held.designName}`) });
    expect(box).not.toBeChecked();
    expect(box).toBeDisabled();
    const cartons = cartonsOf(dialog);
    expect(cartons).toHaveValue(10);
    await user.clear(cartons);
    await user.type(cartons, "25");
    await submitEdit(user, dialog);

    expect(
      await within(dialog).findByText("Đã cập nhật yêu cầu.", undefined, FIRST_READ),
    ).toBeInTheDocument();
    expect(backend.post).toHaveBeenCalledWith(
      `/design-projects/${request.projectId}/quote-requests`,
      {
        deliveryAddressId: DEFAULT_ADDRESS_ID,
        lines: [{ designId: approved, cartons: 25 }],
        requestId: request.id,
        version: request.version,
      },
    );
    expect(nav.push).not.toHaveBeenCalled();
    // The page behind the dialog tells the new count.
    expect(await screen.findByText("25 thùng", undefined, FIRST_READ)).toBeInTheDocument();
  });

  it("keeps the date it was asked with", async () => {
    const date = `${new Date().getFullYear() + 1}-11-20`;
    const request = await asked({ [approved]: 10 }, { desiredDeliveryDate: date });
    show(request);
    const dialog = await openEdit(userEvent.setup());
    expect(within(dialog).getByLabelText("Ngày giao mong muốn")).toHaveTextContent(
      formatDate(date),
    );
  });

  it("cannot keep a line that is not approved, in a closed project either", async () => {
    const user = userEvent.setup();
    const request = await asked({ [approved]: 10, [returned]: 4 });
    const { projectId } = request;
    await archiveProject(projectId, { version: (await getProject(projectId)).version });
    show(request);
    const dialog = await openEdit(user);
    await submitEdit(user, dialog);
    expect(
      await within(dialog).findByText("Đã cập nhật yêu cầu.", undefined, FIRST_READ),
    ).toBeInTheDocument();
    expect(backend.post).toHaveBeenCalledWith(
      `/design-projects/${projectId}/quote-requests`,
      expect.objectContaining({ lines: [{ designId: approved, cartons: 10 }] }),
    );
  });

  it("on a stale version (409 CONFLICT) reads the request again, says so, and edits it from there", async () => {
    const user = userEvent.setup();
    const request = await asked({ [approved]: 10 });
    const { projectId } = request;
    await addDesignToProject(projectId, returned);
    show(request);
    const dialog = await openEdit(user);
    expect(within(dialog).getAllByRole("listitem")).toHaveLength(1);

    // Another tab adds a design meanwhile: the request's version moves on.
    const other = await addProjectQuoteLines(projectId, { lines: linesOf({ [returned]: 3 }) });
    expect(other.request.version).toBe(request.version + 1);

    const cartons = cartonsOf(dialog);
    await user.clear(cartons);
    await user.type(cartons, "12");
    await submitEdit(user, dialog);
    expect(
      await within(dialog).findByText(
        "Yêu cầu vừa thay đổi, vui lòng xem lại.",
        undefined,
        FIRST_READ,
      ),
    ).toBeInTheDocument();
    // The request as it is now: the line added elsewhere is there, nothing of the stale edit kept.
    await waitFor(() => expect(within(dialog).getAllByRole("listitem")).toHaveLength(2));
    expect(cartonsOf(dialog)).toHaveValue(10);

    backend.post.mockClear();
    await submitEdit(user, dialog);
    expect(
      await within(dialog).findByText("Đã cập nhật yêu cầu.", undefined, FIRST_READ),
    ).toBeInTheDocument();
    expect(backend.post).toHaveBeenCalledWith(
      `/design-projects/${projectId}/quote-requests`,
      expect.objectContaining({ requestId: request.id, version: other.request.version }),
    );
  });

  it("says a request we quoted meanwhile cannot be changed (409 QUOTE_REQUEST_ALREADY_QUOTED), and only closes", async () => {
    const user = userEvent.setup();
    const request = await asked({ [approved]: 10 });
    show(request);
    const dialog = await openEdit(user);
    // The quote is drawn while the dialog is open.
    settle(await backend.store.simulateQuoteProjectRequest(request.id));
    await submitEdit(user, dialog);

    expect(
      await within(dialog).findByText(
        /Chúng tôi đã lập báo giá cho yêu cầu này/,
        undefined,
        FIRST_READ,
      ),
    ).toBeInTheDocument();
    // Read again: nothing is open any more, so nothing is left to send.
    expect(within(dialog).queryByRole("button", { name: "Cập nhật yêu cầu" })).toBeNull();
    expect(within(dialog).queryByRole("checkbox")).toBeNull();
    await user.click(within(dialog).getByRole("button", { name: "Đóng" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.queryByRole("button", { name: EDIT })).toBeNull();
    expect((await listProjectQuoteRequests(request.projectId))[0]).toMatchObject({
      status: "CLOSED",
      closedOutcome: "QUOTED",
    });
  });

  it("when the request cannot be read again after a 409 CONFLICT, says so and sends nothing until it is", async () => {
    const user = userEvent.setup();
    const request = await asked({ [approved]: 10 });
    const { projectId } = request;
    await addDesignToProject(projectId, returned);
    show(request);
    const dialog = await openEdit(user);
    const other = await addProjectQuoteLines(projectId, { lines: linesOf({ [returned]: 3 }) });

    // The next read of the requests fails once.
    let failOnce = true;
    failQuoteReads(() => {
      const now = failOnce;
      failOnce = false;
      return now;
    });
    await submitEdit(user, dialog);

    expect(
      await within(dialog).findByText(/chưa tải lại được/, undefined, FIRST_READ),
    ).toBeInTheDocument();
    // The page keeps what it had, says it may be old, and the form over it stays open.
    expect(screen.getByText("Chưa cập nhật được yêu cầu")).toBeInTheDocument();
    // The form still holds the stale version: it cannot be sent.
    expect(within(dialog).getByRole("button", { name: "Cập nhật yêu cầu" })).toBeDisabled();
    expect(within(dialog).getAllByRole("listitem")).toHaveLength(1);

    await user.click(within(dialog).getByRole("button", { name: "Tải lại yêu cầu" }));
    expect(
      await within(dialog).findByText(
        "Yêu cầu vừa thay đổi, vui lòng xem lại.",
        undefined,
        FIRST_READ,
      ),
    ).toBeInTheDocument();
    expect(within(dialog).getAllByRole("listitem")).toHaveLength(2);
    backend.post.mockClear();
    await submitEdit(user, dialog);
    expect(
      await within(dialog).findByText("Đã cập nhật yêu cầu.", undefined, FIRST_READ),
    ).toBeInTheDocument();
    expect(backend.post).toHaveBeenCalledWith(
      `/design-projects/${projectId}/quote-requests`,
      expect.objectContaining({ requestId: request.id, version: other.request.version }),
    );
  });
});

describe("Rút yêu cầu báo giá (BR-25.3)", () => {
  const withdrawCalls = () =>
    backend.post.mock.calls.filter(
      ([url, body]) =>
        String(url).endsWith("/quote-requests") &&
        Array.isArray((body as { lines?: unknown[] }).lines) &&
        (body as { lines: unknown[] }).lines.length === 0,
    );
  const askToWithdraw = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.click(await button(WITHDRAW));
    return within(await screen.findByRole("dialog", { name: "Rút yêu cầu báo giá?" }));
  };

  it("asks first; kept, it sends nothing", async () => {
    const user = userEvent.setup();
    const request = await asked({ [approved]: 10 });
    show(request);
    const confirm = await askToWithdraw(user);
    expect(confirm.getByText(/sẽ đóng và không có báo giá/)).toBeInTheDocument();
    await user.click(confirm.getByRole("button", { name: "Giữ yêu cầu" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(withdrawCalls()).toEqual([]);
    expect((await listProjectQuoteRequests(request.projectId))[0]).toMatchObject({
      status: "OPEN",
    });
  });

  it("confirmed, sends lines: [] with the request's id and version, and the page says it was withdrawn", async () => {
    const user = userEvent.setup();
    const request = await asked({ [approved]: 10 });
    show(request);
    const confirm = await askToWithdraw(user);
    await user.click(confirm.getByRole("button", { name: WITHDRAW }));

    expect(
      await screen.findByText("Quý khách đã rút yêu cầu này.", undefined, FIRST_READ),
    ).toBeInTheDocument();
    expect(withdrawCalls()).toEqual([
      [
        `/design-projects/${request.projectId}/quote-requests`,
        { lines: [], requestId: request.id, version: request.version },
      ],
    ]);
    for (const name of [EDIT, WITHDRAW]) expect(screen.queryByRole("button", { name })).toBeNull();
    // What it asked for stays on it, to look back at.
    expect((await lines()).getByText("10 thùng")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: NAME })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Gửi yêu cầu mới" })).toBeInTheDocument();
  });

  it("on a stale version (409 CONFLICT) reads the request again, says so, and closes nothing", async () => {
    const user = userEvent.setup();
    const request = await asked({ [approved]: 10 });
    const { projectId } = request;
    await addDesignToProject(projectId, returned);
    show(request);
    await lines();
    // Another tab adds a design meanwhile.
    const other = await addProjectQuoteLines(projectId, { lines: linesOf({ [returned]: 3 }) });
    const confirm = await askToWithdraw(user);
    await user.click(confirm.getByRole("button", { name: WITHDRAW }));

    expect(
      await screen.findByText("Yêu cầu vừa thay đổi, vui lòng xem lại.", undefined, FIRST_READ),
    ).toBeInTheDocument();
    expect(withdrawCalls()[0]?.[1]).toEqual({
      lines: [],
      requestId: request.id,
      version: request.version,
    });
    // Read again: the line added elsewhere shows, and the request is still open.
    expect(await screen.findByText("3 thùng", undefined, FIRST_READ)).toBeInTheDocument();
    expect((await listProjectQuoteRequests(projectId))[0]).toMatchObject({
      status: "OPEN",
      version: other.request.version,
    });
    expect(await button(WITHDRAW)).toBeEnabled();
  });

  it("says a request we quoted meanwhile cannot be withdrawn, and offers it no more", async () => {
    const user = userEvent.setup();
    const request = await asked({ [approved]: 10 });
    show(request);
    const confirm = await askToWithdraw(user);
    settle(await backend.store.simulateQuoteProjectRequest(request.id));
    await user.click(confirm.getByRole("button", { name: WITHDRAW }));

    expect(
      await screen.findByText(/Chúng tôi đã lập báo giá cho yêu cầu này/, undefined, FIRST_READ),
    ).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("button", { name: WITHDRAW })).toBeNull());
    expect(screen.getByText("Đang soạn báo giá")).toBeInTheDocument();
  });
});
