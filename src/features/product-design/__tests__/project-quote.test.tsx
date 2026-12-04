import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { MOCK_DESIGN_IDS } from "@/lib/api/mock-fixtures/design-seed";
import { pickDate } from "@/test/date-picker";
import { settle } from "@/test/fake-backend";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import {
  addDesignToProject,
  addProjectQuoteLines,
  archiveProject,
  createProject,
  getProject,
  editProjectQuoteRequest,
  listProjectQuoteRequests,
} from "../api";
import { ProjectQuoteSection } from "../components/project-quote-section";
import { designBackend, type DesignBackend } from "./design-backend";

/** A day the picker offers (its years reach five ahead) and the "not in the past" rule allows. */
const FUTURE_DAY = `${new Date().getFullYear() + 1}-12-31`;

// The project's quote request on its page (docs 12 §4.11, BE PR #560), over the design mock: asking
// and adding go through `quote-request-lines`, an edit through `quote-requests` with the request's
// `requestId` and `version`; a stale version re-reads the request and says so; a closed project asks
// over its approved designs only, and the designs a refusal names are unchecked.

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, replace: vi.fn() }) }));

const { draft, returned, approved } = MOCK_DESIGN_IDS;
// Several mock round trips (~0.2 s each) per test: room for a loaded parallel run.
vi.setConfig({ testTimeout: 15_000 });

const DEFAULT_ADDRESS_ID = "6f1c2a3b-4d5e-4f60-8a71-0b2c3d4e5f60";

const FIRST_READ = { timeout: 3000 } as const;

let backend: DesignBackend;
beforeEach(async () => {
  push.mockReset();
  signIn();
  backend = await designBackend();
});
afterEach(() => {
  vi.restoreAllMocks();
  signOut();
});

/**
 * Reads of the project's requests fail while `failing()` says so; every other read goes through.
 * The pass-through spy of `designBackend` is replaced by one that calls the real client.
 */
function failQuoteReads(failing: () => boolean) {
  backend.get.mockRestore();
  const real = api.get.bind(api);
  backend.get = vi.spyOn(api, "get").mockImplementation((url, ...rest) => {
    if (String(url).endsWith("/quote-requests") && failing()) {
      return Promise.reject(new ApiError(400, "BAD_REQUEST", "x"));
    }
    return real(url, ...rest);
  });
}

/** A project with the given designs. */
async function projectWith(...ids: string[]) {
  const { id } = await createProject({ name: "Bộ ly quán Nhà Mình" });
  for (const designId of ids) await addDesignToProject(id, designId);
  return getProject(id);
}

async function renderSection(projectId: string) {
  const project = await getProject(projectId);
  backend.post.mockClear();
  renderWithProviders(<ProjectQuoteSection project={project} designs={project.designs} />);
  return project;
}

/** As `renderSection`, answering the rendered view. */
async function renderSectionView(projectId: string) {
  const project = await getProject(projectId);
  return renderWithProviders(<ProjectQuoteSection project={project} designs={project.designs} />);
}

const openDialog = async (user: ReturnType<typeof userEvent.setup>, name: string) => {
  await user.click(await screen.findByRole("button", { name }, FIRST_READ));
  const dialog = await screen.findByRole("dialog");
  await within(dialog).findAllByRole("checkbox", undefined, FIRST_READ);
  return dialog;
};

const nameOf = (project: Awaited<ReturnType<typeof getProject>>, id: string) =>
  project.designs.find((design) => design.id === id)!.name;

describe("ProjectQuoteSection", () => {
  it("opens a request over the chosen designs through quote-request-lines, then shows it", async () => {
    const user = userEvent.setup();
    const { id } = await projectWith(approved, returned, draft);
    const project = await renderSection(id);
    expect(
      await screen.findByText("Dự án chưa có yêu cầu báo giá nào.", undefined, FIRST_READ),
    ).toBeInTheDocument();

    const dialog = await openDialog(user, "Yêu cầu báo giá cả dự án");
    // The approved design and the returned one may join (BR-25); a draft never sent may not.
    expect(within(dialog).getAllByRole("checkbox")).toHaveLength(2);
    expect(within(dialog).queryByText(nameOf(project, draft))).not.toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Gửi yêu cầu" }));
    expect(await within(dialog).findByText("Chọn ít nhất một bản.")).toBeInTheDocument();

    await user.click(within(dialog).getByLabelText(new RegExp(nameOf(project, approved))));
    await user.type(within(dialog).getByLabelText("Số thùng mong muốn"), "40");
    await pickDate(
      user,
      within(dialog).getByLabelText("Ngày giao mong muốn (không bắt buộc)"),
      FUTURE_DAY,
    );
    await user.click(within(dialog).getByRole("button", { name: "Gửi yêu cầu" }));

    expect(
      await within(dialog).findByText(
        "Đã gửi yêu cầu, Sale sẽ liên hệ qua chat.",
        undefined,
        FIRST_READ,
      ),
    ).toBeInTheDocument();
    expect(backend.post).toHaveBeenCalledWith(`/design-projects/${id}/quote-request-lines`, {
      deliveryAddressId: DEFAULT_ADDRESS_ID,
      lines: [{ designId: approved, cartons: 40 }],
      desiredDeliveryDate: FUTURE_DAY,
    });
    // Docs 12 §4.11.34: the system opens the chat with Sale, where the request's card is.
    expect(push).toHaveBeenCalledWith(`/chat/new?kind=DESIGN_PROJECT&id=${id}&open=now`);

    await user.click(within(dialog).getByRole("button", { name: "Đóng" }));
    const lines = await screen.findByRole("list", { name: "Các bản trong yêu cầu" });
    expect(within(lines).getByText(nameOf(project, approved))).toBeInTheDocument();
    expect(within(lines).getByText("40 thùng")).toBeInTheDocument();
    expect(screen.getByText("Đang chờ báo giá")).toBeInTheDocument();
    expect(screen.getByText("Đã duyệt 1/1")).toBeInTheDocument();
  });

  it("adds a returned design to the open request, warning that the quote will wait for it", async () => {
    const user = userEvent.setup();
    const { id } = await projectWith(approved, returned);
    await addProjectQuoteLines(id, { lines: [{ designId: approved, cartons: 10 }] });
    const project = await renderSection(id);
    await screen.findByText("Đã duyệt 1/1", undefined, FIRST_READ);

    const dialog = await openDialog(user, "Thêm bản vào yêu cầu");
    // Every design is offered so another address can ask separately; the only fresh design starts chosen.
    expect(within(dialog).getAllByRole("checkbox")).toHaveLength(2);
    expect(within(dialog).getByText("Báo giá sẽ chờ bản chưa duyệt")).toBeInTheDocument();
    await user.type(within(dialog).getByLabelText("Số thùng mong muốn"), "6");
    await user.click(within(dialog).getByRole("button", { name: "Thêm vào yêu cầu" }));

    expect(
      await within(dialog).findByText("Đã cập nhật yêu cầu.", undefined, FIRST_READ),
    ).toBeInTheDocument();
    expect(backend.post).toHaveBeenCalledWith(`/design-projects/${id}/quote-request-lines`, {
      deliveryAddressId: DEFAULT_ADDRESS_ID,
      lines: [{ designId: returned, cartons: 6 }],
    });
    expect(push).not.toHaveBeenCalled();

    await user.click(within(dialog).getByRole("button", { name: "Đóng" }));
    // Each design's status on the request, the reason the returned one came back, "Đã duyệt x/y".
    expect(await screen.findByText("Đã duyệt 1/2", undefined, FIRST_READ)).toBeInTheDocument();
    const lines = screen.getByRole("list", { name: "Các bản trong yêu cầu" });
    const line = within(lines).getByText(nameOf(project, returned)).closest("li")!;
    expect(within(line as HTMLElement).getByText("Bị trả lại")).toBeInTheDocument();
    expect(within(line as HTMLElement).getByText(/^Lý do trả lại:/)).toBeInTheDocument();
  });

  it("edits the open request through quote-requests with its requestId and version", async () => {
    const user = userEvent.setup();
    const { id } = await projectWith(approved, returned);
    const asked = await addProjectQuoteLines(id, {
      lines: [
        { designId: approved, cartons: 10 },
        { designId: returned, cartons: 4 },
      ],
    });
    const project = await renderSection(id);
    await screen.findByText("10 thùng", undefined, FIRST_READ);

    const dialog = await openDialog(user, "Sửa yêu cầu báo giá cả dự án");
    const rows = within(dialog).getAllByRole("listitem");
    expect(rows).toHaveLength(2);
    // Drop the returned design, change the approved one's cartons.
    await user.click(within(dialog).getByLabelText(new RegExp(nameOf(project, returned))));
    const cartons = within(dialog).getByLabelText("Số thùng mong muốn");
    expect(cartons).toHaveValue(10);
    await user.clear(cartons);
    await user.type(cartons, "25");
    await submitEdit(user, dialog);

    expect(
      await within(dialog).findByText("Đã cập nhật yêu cầu.", undefined, FIRST_READ),
    ).toBeInTheDocument();
    expect(backend.post).toHaveBeenCalledWith(`/design-projects/${id}/quote-requests`, {
      deliveryAddressId: DEFAULT_ADDRESS_ID,
      lines: [{ designId: approved, cartons: 25 }],
      requestId: asked.request.id,
      version: asked.request.version,
    });
    expect(push).not.toHaveBeenCalled();
  });

  it("on a stale version (409 CONFLICT) reads the request again, says so, and edits it from there", async () => {
    const user = userEvent.setup();
    const { id } = await projectWith(approved, returned);
    const first = await addProjectQuoteLines(id, { lines: [{ designId: approved, cartons: 10 }] });
    const project = await renderSection(id);
    await screen.findByText("10 thùng", undefined, FIRST_READ);
    const dialog = await openDialog(user, "Sửa yêu cầu báo giá cả dự án");
    expect(within(dialog).getAllByRole("listitem")).toHaveLength(1);

    // Another tab adds a design meanwhile: the request's version moves on.
    const other = await addProjectQuoteLines(id, { lines: [{ designId: returned, cartons: 3 }] });
    expect(other.request.version).toBe(first.request.version + 1);

    const cartons = within(dialog).getByLabelText("Số thùng mong muốn");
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
    expect(within(dialog).getByLabelText(new RegExp(nameOf(project, returned)))).toBeChecked();
    const approvedCartons = within(dialog)
      .getAllByLabelText("Số thùng mong muốn")
      .find((input) => input.id === `project-quote-${approved}-cartons`);
    expect(approvedCartons).toHaveValue(10);

    backend.post.mockClear();
    await submitEdit(user, dialog);
    expect(
      await within(dialog).findByText("Đã cập nhật yêu cầu.", undefined, FIRST_READ),
    ).toBeInTheDocument();
    expect(backend.post).toHaveBeenCalledWith(
      `/design-projects/${id}/quote-requests`,
      expect.objectContaining({ requestId: first.request.id, version: other.request.version }),
    );
  });

  it("says a request Sales quoted meanwhile cannot be edited (409 QUOTE_REQUEST_ALREADY_QUOTED), and only closes", async () => {
    const user = userEvent.setup();
    const { id } = await projectWith(approved);
    const asked = await addProjectQuoteLines(id, { lines: [{ designId: approved, cartons: 10 }] });
    await renderSection(id);
    await screen.findByText("10 thùng", undefined, FIRST_READ);
    const dialog = await openDialog(user, "Sửa yêu cầu báo giá cả dự án");
    // Sales draw the quote while the dialog is open.
    settle(await backend.store.simulateQuoteProjectRequest(asked.request.id));
    await submitEdit(user, dialog);

    expect(
      await within(dialog).findByText(/Sale đã lập báo giá cho yêu cầu này/, undefined, FIRST_READ),
    ).toBeInTheDocument();
    // Read again: nothing is open any more, so nothing is left to send.
    expect(within(dialog).queryByRole("button", { name: "Cập nhật yêu cầu" })).toBeNull();
    expect(within(dialog).queryByRole("checkbox")).toBeNull();
    expect(within(dialog).getByRole("button", { name: "Đóng" })).toBeEnabled();
    const [quoted] = await listProjectQuoteRequests(id);
    expect(quoted).toMatchObject({ status: "CLOSED", closedOutcome: "QUOTED" });
  });

  it("when the request cannot be read again after a 409 CONFLICT, says so and sends nothing until it is", async () => {
    const user = userEvent.setup();
    const { id } = await projectWith(approved, returned);
    const first = await addProjectQuoteLines(id, { lines: [{ designId: approved, cartons: 10 }] });
    await renderSection(id);
    await screen.findByText("10 thùng", undefined, FIRST_READ);
    const dialog = await openDialog(user, "Sửa yêu cầu báo giá cả dự án");
    const other = await addProjectQuoteLines(id, { lines: [{ designId: returned, cartons: 3 }] });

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
      `/design-projects/${id}/quote-requests`,
      expect.objectContaining({ requestId: first.request.id, version: other.request.version }),
    );
  });

  it("adding starts the shared date blank and keeps the request's date when left so", async () => {
    const user = userEvent.setup();
    const { id } = await projectWith(approved, returned);
    const FUTURE = `${new Date().getFullYear() + 1}-11-20`;
    await addProjectQuoteLines(id, {
      lines: [{ designId: approved, cartons: 10 }],
      desiredDeliveryDate: FUTURE,
    });
    await renderSection(id);
    await screen.findByText("10 thùng", undefined, FIRST_READ);
    const dialog = await openDialog(user, "Thêm bản vào yêu cầu");

    const date = within(dialog).getByLabelText("Ngày giao mong muốn (không bắt buộc)");
    expect(date).toHaveTextContent("Chọn ngày");
    expect(date).toHaveAccessibleDescription(/Hiện tại:/);
    await user.type(within(dialog).getByLabelText("Số thùng mong muốn"), "2");
    await user.click(within(dialog).getByRole("button", { name: "Thêm vào yêu cầu" }));
    expect(
      await within(dialog).findByText("Đã cập nhật yêu cầu.", undefined, FIRST_READ),
    ).toBeInTheDocument();
    expect(backend.post).toHaveBeenCalledWith(`/design-projects/${id}/quote-request-lines`, {
      deliveryAddressId: DEFAULT_ADDRESS_ID,
      lines: [{ designId: returned, cartons: 2 }],
    });
    expect((await listProjectQuoteRequests(id))[0]?.desiredDeliveryDate).toBe(FUTURE);
  });

  it("offers no ask while the requests cannot be read, and says so with a retry", async () => {
    const user = userEvent.setup();
    const { id } = await projectWith(approved);
    let failing = true;
    failQuoteReads(() => failing);
    await renderSection(id);

    expect(
      await screen.findByText("Chưa tải được yêu cầu báo giá của dự án.", undefined, FIRST_READ),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Yêu cầu báo giá cả dự án" })).toBeNull();

    failing = false;
    await user.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(
      await screen.findByRole("button", { name: "Yêu cầu báo giá cả dự án" }, FIRST_READ),
    ).toBeInTheDocument();
  });

  it("puts the BE's refusal of a line under that line, counting only the lines sent", async () => {
    const user = userEvent.setup();
    const { id } = await projectWith(approved, returned);
    const project = await renderSection(id);
    backend.post.mockRejectedValueOnce(
      new ApiError(400, "VALIDATION_FAILED", "Dữ liệu không hợp lệ.", [
        { field: "lines[0].cartons", message: "Số thùng từ 1 đến 1.000.000.", code: "Max" },
      ]),
    );

    const dialog = await openDialog(user, "Yêu cầu báo giá cả dự án");
    await user.click(within(dialog).getByLabelText(new RegExp(nameOf(project, returned))));
    const cartons = within(dialog).getByLabelText("Số thùng mong muốn");
    await user.type(cartons, "999");
    await user.click(within(dialog).getByRole("button", { name: "Gửi yêu cầu" }));

    await waitFor(() => expect(cartons).toHaveAttribute("aria-invalid", "true"));
    expect(within(dialog).getByText("Số thùng từ 1 đến 1.000.000.")).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });

  it("unchecks and locks the designs a 409 DESIGN_PROJECT_ARCHIVED names in details.designIds", async () => {
    const user = userEvent.setup();
    const { id } = await projectWith(approved, returned);
    const project = await renderSection(id);
    const dialog = await openDialog(user, "Yêu cầu báo giá cả dự án");
    const approvedBox = within(dialog).getByLabelText(new RegExp(nameOf(project, approved)));
    const returnedBox = within(dialog).getByLabelText(new RegExp(nameOf(project, returned)));
    await user.click(approvedBox);
    await user.click(returnedBox);
    for (const cartons of within(dialog).getAllByLabelText("Số thùng mong muốn")) {
      await user.type(cartons, "5");
    }
    // The project is closed meanwhile, in another tab: the returned draft can no longer be asked.
    await archiveProject(id, { version: (await getProject(id)).version });
    await user.click(within(dialog).getByRole("button", { name: "Gửi yêu cầu" }));

    expect(
      await within(dialog).findByText(
        /chỉ yêu cầu báo giá được cho bản đã duyệt/,
        undefined,
        FIRST_READ,
      ),
    ).toBeInTheDocument();
    await waitFor(() => expect(returnedBox).not.toBeChecked());
    expect(returnedBox).toBeDisabled();
    expect(
      within(dialog).getByText("Dự án đã đóng: chỉ chọn được bản đã duyệt."),
    ).toBeInTheDocument();
    expect(approvedBox).toBeChecked();
    // Asking again is allowed: the approved design alone goes now.
    await user.click(within(dialog).getByRole("button", { name: "Gửi yêu cầu" }));
    expect(
      await within(dialog).findByText(
        "Đã gửi yêu cầu, Sale sẽ liên hệ qua chat.",
        undefined,
        FIRST_READ,
      ),
    ).toBeInTheDocument();
    expect(backend.post).toHaveBeenLastCalledWith(`/design-projects/${id}/quote-request-lines`, {
      deliveryAddressId: DEFAULT_ADDRESS_ID,
      lines: [{ designId: approved, cartons: 5 }],
    });
  });

  it("is not shown on a project without a design that can join and nothing asked (sf-12)", async () => {
    const { id } = await projectWith(draft);
    await renderSection(id);
    await waitFor(() =>
      expect(backend.get.mock.calls.some(([url]) => String(url).includes("quote-requests"))).toBe(
        true,
      ),
    );
    expect(screen.queryByRole("button", { name: "Yêu cầu báo giá cả dự án" })).toBeNull();
    expect(screen.queryByRole("heading", { name: "Báo giá cả dự án" })).toBeNull();
  });

  it("still asks on a closed project, over its approved designs only", async () => {
    const user = userEvent.setup();
    const { id } = await projectWith(approved, returned);
    await archiveProject(id, { version: (await getProject(id)).version });
    const project = await renderSection(id);

    const dialog = await openDialog(user, "Yêu cầu báo giá cả dự án");
    expect(within(dialog).getAllByRole("checkbox")).toHaveLength(1);
    expect(within(dialog).queryByText(nameOf(project, returned))).not.toBeInTheDocument();
    expect(within(dialog).getByText("Chỉ bản đã duyệt · Số thùng là gợi ý")).toBeInTheDocument();
    await user.type(within(dialog).getByLabelText("Số thùng mong muốn"), "7");
    await user.click(within(dialog).getByRole("button", { name: "Gửi yêu cầu" }));
    expect(
      await within(dialog).findByText(
        "Đã gửi yêu cầu, Sale sẽ liên hệ qua chat.",
        undefined,
        FIRST_READ,
      ),
    ).toBeInTheDocument();
    expect(backend.post).toHaveBeenCalledWith(`/design-projects/${id}/quote-request-lines`, {
      deliveryAddressId: DEFAULT_ADDRESS_ID,
      lines: [{ designId: approved, cartons: 7 }],
    });
  });

  it("on a closed project, an edit cannot keep a line that is not approved", async () => {
    const user = userEvent.setup();
    const { id } = await projectWith(approved, returned);
    const asked = await addProjectQuoteLines(id, {
      lines: [
        { designId: approved, cartons: 10 },
        { designId: returned, cartons: 4 },
      ],
    });
    await archiveProject(id, { version: (await getProject(id)).version });
    const project = await renderSection(id);
    await screen.findByText("10 thùng", undefined, FIRST_READ);

    const dialog = await openDialog(user, "Sửa yêu cầu báo giá cả dự án");
    const returnedBox = within(dialog).getByLabelText(new RegExp(nameOf(project, returned)));
    expect(returnedBox).not.toBeChecked();
    expect(returnedBox).toBeDisabled();
    await submitEdit(user, dialog);
    expect(
      await within(dialog).findByText("Đã cập nhật yêu cầu.", undefined, FIRST_READ),
    ).toBeInTheDocument();
    expect(backend.post).toHaveBeenCalledWith(`/design-projects/${id}/quote-requests`, {
      deliveryAddressId: DEFAULT_ADDRESS_ID,
      lines: [{ designId: approved, cartons: 10 }],
      requestId: asked.request.id,
      version: asked.request.version,
    });
  });
});

describe("Rút yêu cầu báo giá (BR-25.3)", () => {
  const WITHDRAW = "Rút yêu cầu báo giá";
  const withdrawCalls = () =>
    backend.post.mock.calls.filter(
      ([url, body]) =>
        String(url).endsWith("/quote-requests") &&
        Array.isArray((body as { lines?: unknown[] }).lines) &&
        (body as { lines: unknown[] }).lines.length === 0,
    );

  it("is offered only while a request is open: not before one, nor once it is closed or quoted", async () => {
    const { id } = await projectWith(approved, returned);
    const view = await renderSectionView(id);
    await screen.findByText("Dự án chưa có yêu cầu báo giá nào.", undefined, FIRST_READ);
    expect(screen.queryByRole("button", { name: WITHDRAW })).toBeNull();
    view.unmount();

    const asked = await addProjectQuoteLines(id, { lines: [{ designId: approved, cartons: 10 }] });
    const open = await renderSectionView(id);
    expect(await screen.findByRole("button", { name: WITHDRAW }, FIRST_READ)).toBeInTheDocument();
    open.unmount();

    // Closed by the customer's own edit to no line: nothing to withdraw.
    await editProjectQuoteRequest(id, {
      lines: [],
      requestId: asked.request.id,
      version: asked.request.version,
    });
    const closed = await renderSectionView(id);
    await screen.findByText("Đã đóng", undefined, FIRST_READ);
    expect(screen.queryByRole("button", { name: WITHDRAW })).toBeNull();
    closed.unmount();

    // Quoted by Sales: nothing to withdraw either.
    const again = await addProjectQuoteLines(id, { lines: [{ designId: approved, cartons: 3 }] });
    settle(await backend.store.simulateQuoteProjectRequest(again.request.id));
    await renderSectionView(id);
    await screen.findByText("Sale đang soạn báo giá", undefined, FIRST_READ);
    expect(screen.queryByRole("button", { name: WITHDRAW })).toBeNull();
  });

  it("asks first; kept, it sends nothing", async () => {
    const user = userEvent.setup();
    const { id } = await projectWith(approved);
    await addProjectQuoteLines(id, { lines: [{ designId: approved, cartons: 10 }] });
    await renderSection(id);
    await user.click(await screen.findByRole("button", { name: WITHDRAW }, FIRST_READ));
    const confirm = await screen.findByRole("dialog", { name: "Rút yêu cầu báo giá?" });
    expect(within(confirm).getByText(/sẽ được đóng/)).toBeInTheDocument();
    await user.click(within(confirm).getByRole("button", { name: "Giữ yêu cầu" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(withdrawCalls()).toEqual([]);
    expect((await listProjectQuoteRequests(id))[0]).toMatchObject({ status: "OPEN" });
  });

  it("confirmed, sends lines: [] with the request's id and version, and the section has no open request", async () => {
    const user = userEvent.setup();
    const { id } = await projectWith(approved);
    const asked = await addProjectQuoteLines(id, { lines: [{ designId: approved, cartons: 10 }] });
    await renderSection(id);
    await user.click(await screen.findByRole("button", { name: WITHDRAW }, FIRST_READ));
    const confirm = await screen.findByRole("dialog", { name: "Rút yêu cầu báo giá?" });
    await user.click(within(confirm).getByRole("button", { name: "Rút yêu cầu" }));

    expect(await screen.findByText("Đã đóng", undefined, FIRST_READ)).toBeInTheDocument();
    expect(withdrawCalls()).toEqual([
      [
        `/design-projects/${id}/quote-requests`,
        { lines: [], requestId: asked.request.id, version: asked.request.version },
      ],
    ]);
    expect(screen.queryByRole("button", { name: WITHDRAW })).toBeNull();
    expect(screen.queryByRole("button", { name: "Sửa yêu cầu báo giá cả dự án" })).toBeNull();
    expect(screen.getByRole("button", { name: "Yêu cầu báo giá cả dự án" })).toBeInTheDocument();
    expect((await listProjectQuoteRequests(id))[0]).toMatchObject({ status: "CLOSED" });
  });

  it("on a stale version (409 CONFLICT) reads the request again, says so, and closes nothing", async () => {
    const user = userEvent.setup();
    const { id } = await projectWith(approved, returned);
    const first = await addProjectQuoteLines(id, { lines: [{ designId: approved, cartons: 10 }] });
    await renderSection(id);
    await screen.findByText("10 thùng", undefined, FIRST_READ);
    // Another tab adds a design meanwhile.
    const other = await addProjectQuoteLines(id, { lines: [{ designId: returned, cartons: 3 }] });

    await user.click(screen.getByRole("button", { name: WITHDRAW }));
    const confirm = await screen.findByRole("dialog", { name: "Rút yêu cầu báo giá?" });
    await user.click(within(confirm).getByRole("button", { name: "Rút yêu cầu" }));

    expect(
      await screen.findByText("Yêu cầu vừa thay đổi, vui lòng xem lại.", undefined, FIRST_READ),
    ).toBeInTheDocument();
    expect(withdrawCalls()[0]?.[1]).toEqual({
      lines: [],
      requestId: first.request.id,
      version: first.request.version,
    });
    // Read again: the line added elsewhere shows, and the request is still open.
    expect(await screen.findByText("Đã duyệt 1/2", undefined, FIRST_READ)).toBeInTheDocument();
    expect((await listProjectQuoteRequests(id))[0]).toMatchObject({
      status: "OPEN",
      version: other.request.version,
    });
    expect(screen.getByRole("button", { name: WITHDRAW })).toBeEnabled();
  });

  it("says a request Sales quoted meanwhile cannot be withdrawn, and offers it no more", async () => {
    const user = userEvent.setup();
    const { id } = await projectWith(approved);
    const asked = await addProjectQuoteLines(id, { lines: [{ designId: approved, cartons: 10 }] });
    await renderSection(id);
    await user.click(await screen.findByRole("button", { name: WITHDRAW }, FIRST_READ));
    settle(await backend.store.simulateQuoteProjectRequest(asked.request.id));
    const confirm = await screen.findByRole("dialog", { name: "Rút yêu cầu báo giá?" });
    await user.click(within(confirm).getByRole("button", { name: "Rút yêu cầu" }));

    expect(
      await screen.findByText(/Sale đã lập báo giá cho yêu cầu này/, undefined, FIRST_READ),
    ).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("button", { name: WITHDRAW })).toBeNull());
    expect(screen.getByText("Sale đang soạn báo giá")).toBeInTheDocument();
  });
});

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

it("shows each open request under its own delivery address", async () => {
  const { id } = await projectWith(approved);
  await addProjectQuoteLines(id, {
    lines: [{ designId: approved, cartons: 10 }],
    deliveryAddressId: DEFAULT_ADDRESS_ID,
  });
  await addProjectQuoteLines(id, {
    lines: [{ designId: approved, cartons: 20 }],
    deliveryAddressId: "7a2d3b4c-5e6f-4a70-9b82-1c3d4e5f6a71",
  });
  await renderSection(id);
  // The label is lighter than the address it names: two spans of one line.
  const addressLine = (address: RegExp) => (_: string, element: Element | null) =>
    element?.tagName === "P" && /^Địa chỉ giao hàng: /.test(element.textContent ?? "")
      ? address.test(element.textContent ?? "")
      : false;
  await screen.findByText(addressLine(/12 Nguyễn Huệ/), undefined, FIRST_READ);
  expect(screen.getByText(addressLine(/45 Tràng Tiền/))).toBeInTheDocument();
  expect(screen.getAllByRole("list", { name: "Các bản trong yêu cầu" })).toHaveLength(2);
  expect(screen.getByText("10 thùng")).toBeInTheDocument();
  expect(screen.getByText("20 thùng")).toBeInTheDocument();
});
