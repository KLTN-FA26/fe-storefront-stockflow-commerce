import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api/error";
import { MOCK_DESIGN_IDS } from "@/lib/api/mock-fixtures/design-seed";
import { pickDate } from "@/test/date-picker";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import {
  addDesignToProject,
  addProjectQuoteLines,
  archiveProject,
  createProject,
  getProject,
} from "../api";
import { ProjectQuoteDialog } from "../components/project-quote-dialog";
import { useProjectQuoteForm } from "../components/use-project-quote-form";
import { AskQuote } from "./ask-quote-harness";
import { designBackend, type DesignBackend } from "./design-backend";

/** A day the picker offers (its years reach five ahead) and the "not in the past" rule allows. */
const FUTURE_DAY = `${new Date().getFullYear() + 1}-12-31`;

// Asking a quote for a project's designs (docs 12 §4.11, BE PR #560), over the design mock: every ask goes through
// `quote-request-lines`; a closed project asks over its approved designs only, and the designs a refusal names are
// unchecked. What becomes of the request is on its own page (`quote-request-screen.test.tsx`).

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

/** A project with the given designs. */
async function projectWith(...ids: string[]) {
  const { id } = await createProject({ name: "Bộ ly quán Nhà Mình" });
  for (const designId of ids) await addDesignToProject(id, designId);
  return getProject(id);
}

async function renderAsk(projectId: string) {
  const project = await getProject(projectId);
  backend.post.mockClear();
  renderWithProviders(<AskQuote project={project} />);
  return project;
}

const openDialog = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(await screen.findByRole("button", { name: /^Xin báo giá: / }, FIRST_READ));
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

describe("asking a quote for designs of a project", () => {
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

  it("opens a request over the chosen designs through quote-request-lines", async () => {
    const user = userEvent.setup();
    const { id } = await projectWith(approved, returned, draft, pending);
    const project = await renderAsk(id);
    const dialog = await openDialog(user);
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
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("starts with the design it was asked from: the first of the list, and the only one chosen", async () => {
    const user = userEvent.setup();
    const { id } = await projectWith(approved);
    const project = await getProject(id);
    const [cup] = project.designs;
    const bag = { ...cup!, id: "7d51f000-0000-4000-8000-0000000000d9", name: "Túi kraft" };
    renderWithProviders(<AskQuote project={project} designs={[cup!, bag]} />);
    await user.click(
      await screen.findByRole("button", { name: "Xin báo giá: Túi kraft" }, FIRST_READ),
    );
    const boxes = await within(await screen.findByRole("dialog")).findAllByRole(
      "checkbox",
      undefined,
      FIRST_READ,
    );
    expect(boxes).toHaveLength(2);
    expect(boxes[0]).toHaveAccessibleName(/^Túi kraft/);
    await waitFor(() => expect(boxes[0]).toBeChecked());
    expect(boxes[1]).not.toBeChecked();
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

  it("puts the BE's refusal of a line under that line, counting only the lines sent", async () => {
    const user = userEvent.setup();
    const { id } = await projectWith(approved, returned);
    await renderAsk(id);
    backend.post.mockRejectedValueOnce(
      new ApiError(400, "VALIDATION_FAILED", "Dữ liệu không hợp lệ.", [
        { field: "lines[0].cartons", message: "Số thùng từ 1 đến 1.000.000.", code: "Max" },
      ]),
    );

    const dialog = await openDialog(user);
    const cartons = cartonsOf(dialog);
    await user.type(cartons, "999");
    await user.click(within(dialog).getByRole("button", { name: "Gửi yêu cầu" }));

    await waitFor(() => expect(cartons).toHaveAttribute("aria-invalid", "true"));
    expect(within(dialog).getByText("Số thùng từ 1 đến 1.000.000.")).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });

  it("still asks on a closed project, over its approved designs only", async () => {
    const user = userEvent.setup();
    const { id } = await projectWith(approved, returned);
    await archiveProject(id, { version: (await getProject(id)).version });
    const project = await renderAsk(id);

    const dialog = await openDialog(user);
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
});
