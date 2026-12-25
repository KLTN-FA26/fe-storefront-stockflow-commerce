import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ComponentProps } from "react";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { registerMockRoute } from "@/lib/api/mock-adapter";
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
import { ProjectQuoteDialog } from "../components/project-quote-dialog";
import { ProjectQuoteSection } from "../components/project-quote-section";
import { useProjectQuoteForm } from "../components/use-project-quote-form";
import { designBackend, type DesignBackend } from "./design-backend";

/** A day the picker offers (its years reach five ahead) and the "not in the past" rule allows. */
const FUTURE_DAY = `${new Date().getFullYear() + 1}-12-31`;

// The project's quote request on its page (docs 12 §4.11, BE PR #560), over the design mock: asking
// and adding go through `quote-request-lines`, an edit through `quote-requests` with the request's
// `requestId` and `version`; a stale version re-reads the request and says so; a closed project asks
// over its approved designs only, and the designs a refusal names are unchecked.

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, replace: vi.fn() }) }));

const { draft, returned, approved, pending } = MOCK_DESIGN_IDS;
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

type Project = Awaited<ReturnType<typeof getProject>>;
const nameOf = (project: Project, id: string) =>
  project.designs.find((design) => design.id === id)!.name;

/** The box of a design in the dialog, and the field of its cartons. */
const boxOf = (dialog: HTMLElement, project: Project, id: string) =>
  within(dialog).getByRole("checkbox", { name: new RegExp(`^${nameOf(project, id)}`) });
const cartonsOf = (dialog: HTMLElement) => within(dialog).getByLabelText(/^Số thùng của /);
const SENT = "Đã gửi yêu cầu. Nhân viên kinh doanh sẽ trả lời trong phần chat.";

describe("ProjectQuoteSection", () => {
  it.each([pending, draft])("blocks an injected unapproved line %s at submit", async (designId) => {
    const project = await projectWith(approved, designId);
    function InjectedQuote() {
      const state = useProjectQuoteForm({
        project,
        designs: project.designs,
        current: null,
        mode: "add",
      });
      return (
        <>
          <button
            onClick={() => {
              state.form.setValue("lines", [{ designId, chosen: true, cartons: "5" }]);
              void state.submit();
            }}
          >
            Send
          </button>
          <p role="alert">{state.form.formState.errors.lines?.message}</p>
        </>
      );
    }
    backend.post.mockClear();
    renderWithProviders(<InjectedQuote />);
    await userEvent.setup().click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByText("Chỉ bản đã duyệt mới xin báo giá được.")).toBeInTheDocument();
    expect(backend.post).not.toHaveBeenCalled();
  });

  it("opens a request over the chosen designs through quote-request-lines, then shows it", async () => {
    const user = userEvent.setup();
    const { id } = await projectWith(approved, returned, draft, pending);
    const project = await renderSection(id);
    // The slip waits to be filled in: the design it can be for, and what will be asked.
    const blank = await screen.findByRole("region", { name: "Yêu cầu báo giá" }, FIRST_READ);
    expect(within(blank).getByText(nameOf(project, approved))).toBeInTheDocument();
    expect(within(blank).getByText("Nơi giao")).toBeInTheDocument();

    const dialog = await openDialog(user, "Điền và gửi");
    // Only the approved design may be chosen.
    expect(within(dialog).getAllByRole("checkbox")).toHaveLength(1);
    expect(within(dialog).queryByText(nameOf(project, returned))).not.toBeInTheDocument();
    expect(within(dialog).queryByText(nameOf(project, pending))).not.toBeInTheDocument();
    expect(within(dialog).queryByText(nameOf(project, draft))).not.toBeInTheDocument();
    expect(within(dialog).getByText(/3 bản chưa duyệt sẽ xin báo giá sau\./)).toBeInTheDocument();
    const box = boxOf(dialog, project, approved);
    expect(box).toBeChecked(); // the only one there is to ask for
    await user.click(box);
    await user.click(within(dialog).getByRole("button", { name: "Gửi yêu cầu" }));
    expect(await within(dialog).findByText("Chọn ít nhất một bản thiết kế.")).toBeInTheDocument();
    expect(backend.post).not.toHaveBeenCalled();

    // Cartons typed for a design ask for it: no box to tick first.
    await user.type(cartonsOf(dialog), "40");
    expect(box).toBeChecked();
    await pickDate(user, within(dialog).getByLabelText("Ngày giao mong muốn"), FUTURE_DAY);
    await user.click(within(dialog).getByRole("button", { name: "Gửi yêu cầu" }));

    expect(await within(dialog).findByText(SENT, undefined, FIRST_READ)).toBeInTheDocument();
    expect(backend.post).toHaveBeenCalledWith(`/design-projects/${id}/quote-request-lines`, {
      deliveryAddressId: DEFAULT_ADDRESS_ID,
      lines: [{ designId: approved, cartons: 40 }],
      desiredDeliveryDate: FUTURE_DAY,
    });
    // Docs 12 §4.11.34: the system opens the chat with us, where the request's card is.
    expect(push).toHaveBeenCalledWith(`/chat/new?kind=DESIGN_PROJECT&id=${id}&open=now`);

    await user.click(within(dialog).getByRole("button", { name: "Đóng" }));
    const lines = await screen.findByRole("list", { name: "Các bản trong yêu cầu" });
    expect(within(lines).getByText(nameOf(project, approved))).toBeInTheDocument();
    expect(within(lines).getByText("40 thùng")).toBeInTheDocument();
    expect(screen.getByText("Đang chờ báo giá")).toBeInTheDocument();
    // Every design is approved: nothing is said of waiting for one.
    expect(screen.queryByText(/^Đã duyệt/)).not.toBeInTheDocument();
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

    const dialog = await openDialog(user, "Sửa yêu cầu");
    const rows = within(dialog).getAllByRole("listitem");
    expect(rows).toHaveLength(2);
    // The unapproved line starts unchosen and locked in an active project.
    const returnedBox = boxOf(dialog, project, returned);
    expect(returnedBox).not.toBeChecked();
    expect(returnedBox).toBeDisabled();
    const cartons = cartonsOf(dialog);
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
    const dialog = await openDialog(user, "Sửa yêu cầu");
    expect(within(dialog).getAllByRole("listitem")).toHaveLength(1);

    // Another tab adds a design meanwhile: the request's version moves on.
    const other = await addProjectQuoteLines(id, { lines: [{ designId: returned, cartons: 3 }] });
    expect(other.request.version).toBe(first.request.version + 1);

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
    expect(boxOf(dialog, project, returned)).not.toBeChecked();
    expect(cartonsOf(dialog)).toHaveValue(10);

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

  it("says a request we quoted meanwhile cannot be edited (409 QUOTE_REQUEST_ALREADY_QUOTED), and only closes", async () => {
    const user = userEvent.setup();
    const { id } = await projectWith(approved);
    const asked = await addProjectQuoteLines(id, { lines: [{ designId: approved, cartons: 10 }] });
    await renderSection(id);
    await screen.findByText("10 thùng", undefined, FIRST_READ);
    const dialog = await openDialog(user, "Sửa yêu cầu");
    // The quote is drawn while the dialog is open.
    settle(await backend.store.simulateQuoteProjectRequest(asked.request.id));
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
    const dialog = await openDialog(user, "Sửa yêu cầu");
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
    // The page keeps the paper it had, says it may be old, and the form over it stays open.
    expect(screen.getByText("Chưa tải lại được yêu cầu")).toBeInTheDocument();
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

  it("does not offer designs already in an open request again, and keeps its date", async () => {
    const user = userEvent.setup();
    const { id } = await projectWith(approved, returned);
    const FUTURE = `${new Date().getFullYear() + 1}-11-20`;
    await addProjectQuoteLines(id, {
      lines: [{ designId: approved, cartons: 10 }],
      desiredDeliveryDate: FUTURE,
    });
    await renderSection(id);
    await screen.findByText("10 thùng", undefined, FIRST_READ);
    expect(screen.queryByRole("button", { name: /^Xin báo giá/ })).toBeNull();
    const dialog = await openDialog(user, "Sửa yêu cầu");
    expect(within(dialog).getByLabelText("Ngày giao mong muốn")).not.toHaveTextContent("Chọn ngày");
    expect((await listProjectQuoteRequests(id))[0]?.desiredDeliveryDate).toBe(FUTURE);
  });

  it("counts what is asked already in one line, and starts on the only design left: chosen, the cursor in its cartons", async () => {
    const user = userEvent.setup();
    const { id } = await projectWith(approved);
    const project = await getProject(id);
    const [asked] = project.designs;
    const left = { ...asked!, id: "7d51f000-0000-4000-8000-0000000000d9", name: "Túi kraft" };
    const { request } = await addProjectQuoteLines(id, {
      lines: [{ designId: approved, cartons: 10 }],
    });
    renderWithProviders(
      <ProjectQuoteDialog
        mode="add"
        project={project}
        designs={[asked!, left]}
        current={request}
        open
        onOpenChange={vi.fn()}
      />,
    );
    const dialog = await screen.findByRole("dialog");
    const box = await within(dialog).findByRole("checkbox", { name: /^Túi kraft/ }, FIRST_READ);
    expect(box).toBeChecked();
    expect(within(dialog).getAllByRole("checkbox")).toHaveLength(1);
    expect(within(dialog).getByText("1 bản đã yêu cầu báo giá")).toBeInTheDocument();
    expect(cartonsOf(dialog)).toHaveFocus();
    await user.click(within(dialog).getByRole("button", { name: /^(Gửi|Thêm vào) yêu cầu$/ }));
    await waitFor(() => expect(cartonsOf(dialog)).toHaveAttribute("aria-invalid", "true"));
  });

  it("offers no ask while the requests cannot be read, and says so with a retry", async () => {
    const user = userEvent.setup();
    const { id } = await projectWith(approved);
    let failing = true;
    failQuoteReads(() => failing);
    await renderSection(id);

    expect(
      await screen.findByText("Chưa tải được yêu cầu của dự án này.", undefined, FIRST_READ),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Điền và gửi" })).toBeNull();

    failing = false;
    await user.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(
      await screen.findByRole("button", { name: "Điền và gửi" }, FIRST_READ),
    ).toBeInTheDocument();
  });

  it("puts the BE's refusal of a line under that line, counting only the lines sent", async () => {
    const user = userEvent.setup();
    const { id } = await projectWith(approved, returned);
    await renderSection(id);
    backend.post.mockRejectedValueOnce(
      new ApiError(400, "VALIDATION_FAILED", "Dữ liệu không hợp lệ.", [
        { field: "lines[0].cartons", message: "Số thùng từ 1 đến 1.000.000.", code: "Max" },
      ]),
    );

    const dialog = await openDialog(user, "Điền và gửi");
    const cartons = cartonsOf(dialog);
    await user.type(cartons, "999");
    await user.click(within(dialog).getByRole("button", { name: "Gửi yêu cầu" }));

    await waitFor(() => expect(cartons).toHaveAttribute("aria-invalid", "true"));
    expect(within(dialog).getByText("Số thùng từ 1 đến 1.000.000.")).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });

  it("shows what a request will ask while no design is approved, without a way to send it (sf-12)", async () => {
    const { id } = await projectWith(draft);
    const project = await renderSection(id);
    const blank = await screen.findByRole("region", { name: "Yêu cầu báo giá" }, FIRST_READ);
    expect(within(blank).getByText("Gửi được khi có bản đã duyệt.")).toBeInTheDocument();
    expect(within(blank).getByText(nameOf(project, draft))).toBeInTheDocument();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("still asks on a closed project, over its approved designs only", async () => {
    const user = userEvent.setup();
    const { id } = await projectWith(approved, returned);
    await archiveProject(id, { version: (await getProject(id)).version });
    const project = await renderSection(id);

    const dialog = await openDialog(user, "Điền và gửi");
    expect(within(dialog).getAllByRole("checkbox")).toHaveLength(1);
    expect(within(dialog).queryByText(nameOf(project, returned))).not.toBeInTheDocument();
    expect(
      within(dialog).getByText(/^Số thùng chính thức ghi trong báo giá\./),
    ).toBeInTheDocument();
    await user.type(cartonsOf(dialog), "7");
    await user.click(within(dialog).getByRole("button", { name: "Gửi yêu cầu" }));
    expect(await within(dialog).findByText(SENT, undefined, FIRST_READ)).toBeInTheDocument();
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

    const dialog = await openDialog(user, "Sửa yêu cầu");
    const returnedBox = boxOf(dialog, project, returned);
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
  const WITHDRAW = "Rút yêu cầu";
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
    await screen.findByRole("button", { name: "Điền và gửi" }, FIRST_READ);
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
    // Told under the paper. Closing it dropped its lines: nothing is said to have been asked.
    await screen.findByText(/^Đã đóng ngày \d{2}\/\d{2}\/\d{4}$/, undefined, FIRST_READ);
    expect(screen.queryByRole("button", { name: WITHDRAW })).toBeNull();
    closed.unmount();

    // Quoted: nothing to withdraw either.
    const again = await addProjectQuoteLines(id, { lines: [{ designId: approved, cartons: 3 }] });
    settle(await backend.store.simulateQuoteProjectRequest(again.request.id));
    await renderSectionView(id);
    await screen.findByText("Đang soạn báo giá", undefined, FIRST_READ);
    expect(screen.queryByRole("button", { name: WITHDRAW })).toBeNull();
  });

  it("asks first; kept, it sends nothing", async () => {
    const user = userEvent.setup();
    const { id } = await projectWith(approved);
    await addProjectQuoteLines(id, { lines: [{ designId: approved, cartons: 10 }] });
    await renderSection(id);
    await user.click(await screen.findByRole("button", { name: WITHDRAW }, FIRST_READ));
    const confirm = await screen.findByRole("dialog", { name: "Rút yêu cầu báo giá?" });
    expect(within(confirm).getByText(/sẽ đóng và không có báo giá/)).toBeInTheDocument();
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

    expect(await screen.findByText(/^Đã đóng ngày /, undefined, FIRST_READ)).toBeInTheDocument();
    expect(withdrawCalls()).toEqual([
      [
        `/design-projects/${id}/quote-requests`,
        { lines: [], requestId: asked.request.id, version: asked.request.version },
      ],
    ]);
    expect(screen.queryByRole("button", { name: WITHDRAW })).toBeNull();
    expect(screen.queryByRole("button", { name: "Sửa yêu cầu" })).toBeNull();
    expect(screen.getByRole("button", { name: "Điền và gửi" })).toBeInTheDocument();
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
    expect(
      await screen.findByText(/^Đã duyệt 1\/2 bản\./, undefined, FIRST_READ),
    ).toBeInTheDocument();
    expect((await listProjectQuoteRequests(id))[0]).toMatchObject({
      status: "OPEN",
      version: other.request.version,
    });
    expect(screen.getByRole("button", { name: WITHDRAW })).toBeEnabled();
  });

  it("says a request we quoted meanwhile cannot be withdrawn, and offers it no more", async () => {
    const user = userEvent.setup();
    const { id } = await projectWith(approved);
    const asked = await addProjectQuoteLines(id, { lines: [{ designId: approved, cartons: 10 }] });
    await renderSection(id);
    await user.click(await screen.findByRole("button", { name: WITHDRAW }, FIRST_READ));
    settle(await backend.store.simulateQuoteProjectRequest(asked.request.id));
    const confirm = await screen.findByRole("dialog", { name: "Rút yêu cầu báo giá?" });
    await user.click(within(confirm).getByRole("button", { name: "Rút yêu cầu" }));

    expect(
      await screen.findByText(/Chúng tôi đã lập báo giá cho yêu cầu này/, undefined, FIRST_READ),
    ).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("button", { name: WITHDRAW })).toBeNull());
    expect(screen.getByText("Đang soạn báo giá")).toBeInTheDocument();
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
  await screen.findByText(/12 Nguyễn Huệ/, undefined, FIRST_READ);
  expect(
    screen
      .getAllByRole("definition")
      .map((place) => place.textContent)
      .filter((text) => /Nguyễn Huệ|Tràng Tiền/.test(text ?? "")),
  ).toHaveLength(2);
  expect(screen.getAllByText("Nơi giao")).toHaveLength(2);
  expect(screen.getByText(/45 Tràng Tiền/)).toBeInTheDocument();
  expect(screen.getAllByRole("list", { name: "Các bản trong yêu cầu" })).toHaveLength(2);
  expect(screen.getByText("10 thùng")).toBeInTheDocument();
  expect(screen.getByText("20 thùng")).toBeInTheDocument();
  const user = userEvent.setup();
  await user.click(screen.getAllByRole("button", { name: "Sửa yêu cầu" })[1]!);
  const dialog = await screen.findByRole("dialog", { name: "Sửa yêu cầu" });
  expect(await within(dialog).findByLabelText(/^Số thùng của /, undefined, FIRST_READ)).toHaveValue(
    10,
  );
});

it("tells under the paper what a request we closed had asked for", async () => {
  const { id } = await projectWith(approved, returned);
  const { request } = await addProjectQuoteLines(id, {
    lines: [
      { designId: approved, cartons: 10 },
      { designId: returned, cartons: 1500 },
    ],
  });
  registerMockRoute("GET", "/design-projects/:id/quote-requests", () => ({
    status: 200,
    headers: {},
    data: {
      success: true,
      data: [
        {
          ...request,
          status: "CLOSED",
          closedOutcome: "CLOSED_BY_STAFF",
          closedAt: "2026-12-10T03:00:00Z",
        },
      ],
    },
  }));
  const project = await renderSection(id);
  const past = await screen.findByRole("region", { name: "Yêu cầu trước đây" }, FIRST_READ);
  // Its lines come sorted by their designs' ids, which are new in every run.
  const told = within(past).getByText(/^Đã đóng ngày 10\/12\/2026: .+, .+$/);
  expect(told).toHaveTextContent(`${nameOf(project, approved)} 10 thùng`);
  expect(told).toHaveTextContent(`${nameOf(project, returned)} 1.500 thùng`);
  // Nothing of it stands in the way of asking again.
  expect(screen.getByRole("button", { name: "Điền và gửi" })).toBeInTheDocument();
});

describe("the quotes a project was given before", () => {
  const quoteId = (n: number) => `0000000${n}-0000-4000-8000-000000000000`;
  const requestId = (n: number) => `1000000${n}-0000-4000-8000-000000000000`;

  /** A project with seven answered requests, newest first: quote 7 answers the newest. */
  async function answered(quoteStates: ComponentProps<typeof ProjectQuoteSection>["quoteStates"]) {
    const { id } = await projectWith(approved);
    const { request } = await addProjectQuoteLines(id, {
      lines: [{ designId: approved, cartons: 10 }],
    });
    registerMockRoute("GET", "/design-projects/:id/quote-requests", () => ({
      status: 200,
      headers: {},
      data: {
        success: true,
        data: [7, 6, 5, 4, 3, 2, 1].map((n) => ({
          ...request,
          id: requestId(n),
          status: "CLOSED",
          closedOutcome: "QUOTED",
          quoteId: quoteId(n),
          quoteNumber: `QT-${n}`,
          requestedAt: `2026-12-0${n}T03:00:00Z`,
        })),
      },
    }));
    const project = await getProject(id);
    renderWithProviders(
      <ProjectQuoteSection
        project={project}
        designs={project.designs}
        quoteStates={quoteStates}
        renderProgress={(asked) => <p>Tiến độ {asked}</p>}
      />,
    );
    await screen.findAllByRole("region", { name: "Yêu cầu báo giá" }, FIRST_READ);
    return project;
  }
  const states = new Map(
    [1, 2, 3, 4, 5, 6, 7].map((n) => [
      quoteId(n),
      n === 5
        ? { label: "Chờ Quý khách trả lời", waits: true }
        : { label: "Đã tạo đơn", waits: false },
    ]),
  );
  const papers = () => screen.getAllByText(/^Tiến độ/).map((told) => told.textContent);

  afterEach(() => window.history.replaceState(null, "", "/"));

  it("are told in a line each, with a paper for the newest and for one that waits for the customer", async () => {
    const project = await answered(states);
    expect(papers()).toEqual([`Tiến độ ${requestId(7)}`, `Tiến độ ${requestId(5)}`]);
    const list = screen.getByRole("region", { name: "Báo giá trước đây" });
    const lines = within(list).getAllByRole("listitem");
    expect(lines).toHaveLength(4);
    expect(within(lines[0]!).getByRole("link", { name: "QT-6" })).toHaveAttribute(
      "href",
      `/account/quotes/${quoteId(6)}`,
    );
    expect(lines[0]).toHaveTextContent("Đã tạo đơn");
    expect(lines[0]).toHaveTextContent(`${nameOf(project, approved)} 10 thùng`);
    expect(lines[0]).toHaveTextContent("Yêu cầu ngày 06/12/2026");
  });

  it("are all told when asked for", async () => {
    await answered(states);
    const list = screen.getByRole("region", { name: "Báo giá trước đây" });
    await userEvent.click(within(list).getByRole("button", { name: "Xem cả 5 báo giá" }));
    expect(
      within(list)
        .getAllByRole("link")
        .map((link) => link.textContent),
    ).toEqual(["QT-6", "QT-4", "QT-3", "QT-2", "QT-1"]);
    await userEvent.click(within(list).getByRole("button", { name: "Thu gọn" }));
    expect(within(list).getAllByRole("link")).toHaveLength(4);
  });

  it("have a paper again where a link in the chat led to one of them", async () => {
    window.history.replaceState(null, "", `/#quote-progress-${requestId(2)}`);
    await answered(undefined);
    expect(papers()).toEqual([`Tiến độ ${requestId(7)}`, `Tiến độ ${requestId(2)}`]);
    const list = screen.getByRole("region", { name: "Báo giá trước đây" });
    expect(within(list).queryByRole("link", { name: "QT-2" })).not.toBeInTheDocument();
  });

  it("wait until it is known which of them waits for the customer", async () => {
    await answered("reading");
    expect(papers()).toEqual([`Tiến độ ${requestId(7)}`]);
    expect(screen.queryByRole("region", { name: "Báo giá trước đây" })).not.toBeInTheDocument();
  });
});
