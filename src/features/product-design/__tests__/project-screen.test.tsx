import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MOCK_DESIGN_IDS } from "@/lib/api/mock-fixtures/design-seed";
import { toast } from "@/components/shared/Toast";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { addDesignToProject, addProjectQuoteLines, archiveProject, createProject } from "../api";
import { OpenRoundBanner } from "../components/open-round-banner";
import { ProjectScreen } from "../components/project-screen";
import type { DesignableCatalogue } from "../components/new-design-dialog";
import type { Design } from "../types";
import { designBackend, draftIn, STUDIO_PRODUCTS, type DesignBackend } from "./design-backend";

const env = vi.hoisted(() => ({
  push: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: env.push }),
  usePathname: () => "/design/projects/x",
  useParams: () => ({}),
}));
// The design API is on the mock (the server flag, threaded by context): the panel shows.
vi.mock("@/providers/app-providers", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/providers/app-providers")>();
  return { ...actual, useIsDesignMock: () => true };
});

/** The project menu ("⋯"), which holds closing it. */
const MORE = "Thao tác khác với dự án";
const WAIT = { timeout: 4000 };
vi.setConfig({ testTimeout: 30_000 });
const { draft, returned, pending, approved } = MOCK_DESIGN_IDS;

let backend: DesignBackend;
beforeEach(async () => {
  env.push.mockReset();
  signIn();
  backend = await designBackend();
});
afterEach(() => {
  vi.restoreAllMocks();
  signOut();
});

const catalogue: DesignableCatalogue = {
  status: "ready",
  products: [
    {
      productId: "p-cup",
      title: "Ly giấy 2 lớp 12oz",
      variants: [{ slug: "cup-paper-12oz-wht", sku: "CUP-PAPER-12OZ-WHT", name: null }],
    },
  ],
  stale: false,
  more: null,
  onSearch: vi.fn(),
  variantsOf: async () => [{ slug: "cup-paper-12oz-wht", sku: "CUP-PAPER-12OZ-WHT", name: null }],
};

const show = (projectId: string) =>
  renderWithProviders(<ProjectScreen projectId={projectId} catalogue={catalogue} />);

/** A project holding the given designs. */
async function projectWith(...designIds: string[]) {
  const project = await createProject({ name: "Bộ ly quán Hoa", description: "Ba cỡ ly" });
  for (const id of designIds) await addDesignToProject(project.id, id);
  return project;
}

const cardOf = async (name: string) =>
  (
    await within(await screen.findByRole("list", { name: "Các bản trong dự án" }, WAIT)).findByRole(
      "heading",
      { name },
    )
  ).closest("li") as HTMLElement;

/** The seeded designs' names, read once. */
const nameOf = async (id: string) =>
  ((await backend.get(`/designs/${id}`)) as { data: { name: string } }).data.name;
const names = async () => ({
  draft: await nameOf(draft),
  returned: await nameOf(returned),
  pending: await nameOf(pending),
  approved: await nameOf(approved),
});

describe("ProjectScreen", () => {
  it("shows the designs side by side, each with its status", async () => {
    const project = await projectWith(draft, pending);
    const n = await names();
    show(project.id);

    expect(
      await screen.findByRole("heading", { name: "Bộ ly quán Hoa", level: 1 }, WAIT),
    ).toBeInTheDocument();
    expect(screen.getByText("Ba cỡ ly")).toBeInTheDocument();
    expect(screen.getByText("2/20 bản")).toBeInTheDocument();
    const list = await screen.findByRole("list", { name: "Các bản trong dự án" }, WAIT);
    expect(within(list).getAllByRole("listitem")).toHaveLength(2);
    expect(within(await cardOf(n.draft)).getByText("Bản nháp")).toBeInTheDocument();
    expect(within(await cardOf(n.pending)).getByText("Chờ duyệt kỹ thuật")).toBeInTheDocument();
  });

  it("locks 'Chuyển dự án' for a design under review, with the reason, and moves a draft to another project", async () => {
    const project = await projectWith(draft, pending);
    await createProject({ name: "Bộ ly quán Lan" });
    const n = await names();
    show(project.id);

    // "Chuyển dự án" is in each card's "more" menu (the corner button).
    const pendingCard = within(await cardOf(n.pending));
    await userEvent.click(pendingCard.getByRole("button", { name: /Thao tác khác/ }));
    expect(
      await screen.findByRole("menuitem", { name: /Chuyển .* sang dự án khác/ }),
    ).toHaveAttribute("aria-disabled", "true");
    expect(pendingCard.getByText("Bản đang chờ duyệt, chưa thể chuyển dự án")).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    // The old way out is gone: a design always belongs to a project (BR-23.4).
    expect(screen.queryByRole("button", { name: /khỏi dự án/ })).toBeNull();

    const draftCard = within(await cardOf(n.draft));
    await userEvent.click(draftCard.getByRole("button", { name: /Thao tác khác/ }));
    await userEvent.click(
      await screen.findByRole("menuitem", { name: /Chuyển .* sang dự án khác/ }),
    );
    const dialog = within(await screen.findByRole("dialog", undefined, WAIT));
    // The projects on the left: never the one the design is in.
    const targets = within(await dialog.findByRole("list", { name: "Dự án" }, WAIT));
    expect(targets.queryByRole("button", { name: /Bộ ly quán Hoa/ })).toBeNull();
    expect(dialog.getByRole("button", { name: "Chuyển" })).toBeDisabled(); // none chosen yet
    await userEvent.click(targets.getByRole("button", { name: /Bộ ly quán Lan/ }));
    expect(await dialog.findByText(/Các bản đang có trong/, undefined, WAIT)).toBeInTheDocument();
    const success = vi.spyOn(toast, "success");
    await userEvent.click(dialog.getByRole("button", { name: "Chuyển sang Bộ ly quán Lan" }));
    await waitFor(() =>
      expect(success).toHaveBeenCalledWith(`Đã chuyển “${n.draft}” sang dự án Bộ ly quán Lan`),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull(), WAIT);
    await waitFor(() => expect(screen.queryByRole("heading", { name: n.draft })).toBeNull(), WAIT);
    expect(await screen.findByText("1/20 bản", undefined, WAIT)).toBeInTheDocument();
  });

  it("moves designs of another project into this one; one under review is not listed (BR-23.4)", async () => {
    const other = await createProject({ name: "Bộ ly quán Lan" });
    await addDesignToProject(other.id, draft);
    await addDesignToProject(other.id, pending);
    const project = await projectWith();
    const n = await names();
    show(project.id);

    await userEvent.click(
      await screen.findByRole("button", { name: "Chuyển thiết kế vào dự án" }, WAIT),
    );
    const dialog = within(await screen.findByRole("dialog", undefined, WAIT));
    const projects = within(await dialog.findByRole("list", { name: "Dự án" }, WAIT));
    expect(projects.queryByRole("button", { name: /Bộ ly quán Hoa/ })).toBeNull(); // this one
    await userEvent.click(projects.getByRole("button", { name: /Bộ ly quán Lan/ }));

    // Only the draft is listed: the one under review cannot move, so it is not offered at all.
    expect(
      await dialog.findByRole("checkbox", { name: new RegExp(n.draft) }, WAIT),
    ).toBeInTheDocument();
    expect(dialog.getAllByRole("checkbox")).toHaveLength(1);
    expect(dialog.queryByText(n.pending)).toBeNull();
    await userEvent.click(dialog.getByRole("checkbox", { name: new RegExp(n.draft) }));
    const success = vi.spyOn(toast, "success");
    await userEvent.click(dialog.getByRole("button", { name: "Chuyển 1 bản vào dự án này" }));
    await waitFor(() =>
      expect(success).toHaveBeenCalledWith("Đã chuyển 1 bản vào dự án Bộ ly quán Hoa"),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull(), WAIT);
    expect(await cardOf(n.draft)).toBeInTheDocument();
    expect(await screen.findByText("1/20 bản", undefined, WAIT)).toBeInTheDocument();
  });

  it("leaves 'Đóng dự án' out while a design is under review, at the Duyệt step (sf-12)", async () => {
    const project = await projectWith(draft, pending);
    show(project.id);
    const steps = await screen.findByRole("region", { name: "Các bước của dự án" }, WAIT);
    expect(within(steps).getByRole("listitem", { current: "step" })).toHaveTextContent("Duyệt");
    expect(screen.queryByRole("button", { name: MORE })).toBeNull();
    // Creating is still offered, no longer the page's primary action.
    expect(screen.getByRole("button", { name: "Tạo bản mới trong dự án" })).toBeInTheDocument();
  });

  it("reaches Báo giá with an approved design: one ask, from the steps, opening its dialog", async () => {
    const project = await projectWith(draft, approved);
    show(project.id);
    const steps = await screen.findByRole("region", { name: "Các bước của dự án" }, WAIT);
    expect(await within(steps).findByRole("listitem", { current: "step" }, WAIT)).toHaveTextContent(
      "Báo giá",
    );
    const ask = await within(steps).findByRole("button", { name: "Yêu cầu báo giá" }, WAIT);
    expect(screen.getAllByRole("button", { name: "Yêu cầu báo giá" })).toHaveLength(1);
    // Enabled once the project's requests are read: until then an ask cannot tell a new request
    // from the open one.
    await waitFor(() => expect(ask).toBeEnabled(), WAIT);
    await userEvent.click(ask);
    expect(await screen.findByRole("dialog", undefined, WAIT)).toBeInTheDocument();
  });

  it("offers no 'Thêm vào yêu cầu…' on a card: the quote section adds designs to the request", async () => {
    const project = await projectWith(approved);
    await addProjectQuoteLines(project.id, { lines: [{ designId: approved, cartons: 10 }] });
    const n = await names();
    show(project.id);
    const card = within(await cardOf(n.approved));
    await screen.findByRole("region", { name: "Các bước của dự án" }, WAIT);
    expect(card.queryByRole("button", { name: /Thêm vào yêu cầu báo giá của dự án/ })).toBeNull();
  });

  it("opens the project's quote request at once when reached by 'Xin báo giá' (?ask=quote, K3)", async () => {
    const project = await projectWith(approved);
    renderWithProviders(<ProjectScreen projectId={project.id} catalogue={catalogue} askQuote />);
    const dialog = await screen.findByRole("dialog", undefined, WAIT);
    expect(within(dialog).getByRole("heading", { name: "Yêu cầu báo giá" })).toBeInTheDocument();
  });

  it("offers 'Đóng dự án' when no design is under review", async () => {
    const project = await projectWith(draft);
    show(project.id);
    await userEvent.click(await screen.findByRole("button", { name: MORE }, WAIT));
    expect(await screen.findByRole("menuitem", { name: "Đóng dự án" })).toBeInTheDocument();
  });

  it("closes the project after a confirmation, and the page turns read-only", async () => {
    const project = await projectWith(draft);
    show(project.id);
    await userEvent.click(await screen.findByRole("button", { name: MORE }, WAIT));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Đóng dự án" }));
    const dialog = await screen.findByRole("dialog", { name: "Đóng dự án này?" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Đóng dự án" }));
    expect(
      await screen.findByText("Dự án đã đóng, chỉ để xem", undefined, WAIT),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: MORE })).toBeNull();
  });

  it("starts a new design in the project: the new-design flow carries the project id", async () => {
    const project = await projectWith();
    show(project.id);
    await userEvent.click(
      await screen.findByRole("button", { name: "Tạo bản mới trong dự án" }, WAIT),
    );
    // The only printable variant is chosen for the customer (R6).
    const sku = await screen.findByRole(
      "radio",
      { name: "Ly giấy 2 lớp 12oz (CUP-PAPER-12OZ-WHT)" },
      WAIT,
    );
    await waitFor(() => expect(sku).toBeChecked(), WAIT);
    const start = screen.getByRole("button", { name: "Bắt đầu" });
    await waitFor(() => expect(start).toBeEnabled(), WAIT);
    await userEvent.click(start);
    expect(env.push).toHaveBeenCalledWith(
      `/design/new?variant=cup-paper-12oz-wht&project=${project.id}`,
    );
  });

  it("locks creating and adding at 20 designs", async () => {
    const project = await createProject({ name: "Đầy" });
    for (let i = 0; i < 20; i += 1) {
      await addDesignToProject(
        project.id,
        await draftIn(backend.store, STUDIO_PRODUCTS.cup, undefined, `Bản ${i}`),
      );
    }
    show(project.id);
    // Left out with the reason said once, not two locked buttons (sf-12).
    expect(await screen.findByText("Dự án đã đủ 20 bản.", undefined, WAIT)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Tạo bản mới trong dự án" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Thêm bản sẵn có" })).toBeNull();
  }, 60000);

  it("hides every add, create and submit control in a closed project", async () => {
    const project = await projectWith(draft, returned);
    await archiveProject(project.id, { version: 0 });
    const n = await names();
    show(project.id);

    expect(
      await screen.findByText("Dự án đã đóng, chỉ để xem", undefined, WAIT),
    ).toBeInTheDocument();
    expect(await cardOf(n.draft)).toBeInTheDocument();
    for (const name of ["Tạo bản mới trong dự án", "Thêm bản sẵn có", MORE, "Gửi duyệt"]) {
      expect(screen.queryByRole("button", { name })).toBeNull();
      expect(screen.queryByRole("link", { name })).toBeNull();
    }
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(screen.queryByText(/Đã chọn/)).toBeNull();
    expect(screen.queryByRole("button", { name: /Gỡ .* khỏi dự án/ })).toBeNull();
    // The designs inside still open on their own.
    expect(within(await cardOf(n.draft)).getByRole("link", { name: n.draft })).toBeInTheDocument();
  });

  it("offers no check box nor selection bar: drafts are sent from the studio (BR-19)", async () => {
    const project = await projectWith(draft, returned);
    const n = await names();
    show(project.id);
    expect(
      await screen.findByText(/Mở một bản nháp rồi bấm “Gửi duyệt”/, undefined, WAIT),
    ).toBeInTheDocument();
    expect(within(await cardOf(n.draft)).queryByRole("checkbox")).toBeNull();
    expect(screen.queryByRole("link", { name: "Gửi duyệt" })).toBeNull();
    expect(screen.queryByText(/Đã chọn \d+ bản nháp/)).toBeNull();
  });

  it("deletes a draft from its card's menu, after a confirmation ('Thiết kế của tôi' is gone)", async () => {
    const project = await projectWith(draft);
    const n = await names();
    show(project.id);
    await userEvent.click(
      within(await cardOf(n.draft)).getByRole("button", { name: `Thao tác khác với ${n.draft}` }),
    );
    await userEvent.click(await screen.findByRole("menuitem", { name: `Xóa ${n.draft}` }));
    expect(
      await screen.findByRole("dialog", { name: "Xóa bản nháp này?" }, WAIT),
    ).toBeInTheDocument();
  });

  it("renames the project in a dialog, which closes once saved", async () => {
    const project = await projectWith();
    show(project.id);
    await userEvent.click(
      await screen.findByRole("button", { name: "Sửa tên và mô tả dự án" }, WAIT),
    );
    const dialog = await screen.findByRole("dialog", { name: "Sửa dự án" });
    const box = within(dialog).getByRole("textbox", { name: "Tên dự án" });
    await userEvent.clear(box);
    await userEvent.type(box, "Bộ mới");
    await userEvent.click(within(dialog).getByRole("button", { name: "Lưu" }));
    expect(
      await screen.findByRole("heading", { name: "Bộ mới", level: 1 }, WAIT),
    ).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Sửa dự án" })).toBeNull());
  });

  it("changes the description in the dialog, and clears it when emptied", async () => {
    const user = userEvent.setup();
    const project = await projectWith();
    show(project.id);
    await user.click(await screen.findByRole("button", { name: "Sửa tên và mô tả dự án" }, WAIT));
    const box = screen.getByRole("textbox", { name: "Mô tả dự án" });
    await user.clear(box);
    await user.type(box, "Mô tả đã sửa");
    await user.click(screen.getByRole("button", { name: "Lưu" }));
    expect(await screen.findByText("Mô tả đã sửa", undefined, WAIT)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Sửa tên và mô tả dự án" }));
    await user.clear(screen.getByRole("textbox", { name: "Mô tả dự án" }));
    await user.click(screen.getByRole("button", { name: "Lưu" }));
    await waitFor(() => expect(screen.queryByText("Mô tả đã sửa")).not.toBeInTheDocument(), WAIT);
  });

  it("refuses an empty name when renaming", async () => {
    const project = await projectWith();
    show(project.id);
    await userEvent.click(
      await screen.findByRole("button", { name: "Sửa tên và mô tả dự án" }, WAIT),
    );
    await userEvent.clear(screen.getByRole("textbox", { name: "Tên dự án" }));
    await userEvent.click(screen.getByRole("button", { name: "Lưu" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/tên/i);
    expect(screen.getByRole("textbox", { name: "Tên dự án" })).toBeInTheDocument();
  });

  it("opens a design in the studio from its name; there is no 'Xem 3D' any more", async () => {
    const project = await projectWith(draft);
    const n = await names();
    show(project.id);
    const card = within(await cardOf(n.draft));
    expect(card.getByRole("link", { name: n.draft })).toHaveAttribute("href", `/design/${draft}`);
    expect(card.queryByRole("button", { name: /Xem 3D/ })).not.toBeInTheDocument();
  });

  it("shows an empty state for a project with no design", async () => {
    const project = await projectWith();
    show(project.id);
    expect(
      await screen.findByText("Dự án chưa có bản thiết kế nào", undefined, WAIT),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Đã chọn/)).toBeNull();
  });

  it("says 'Không tìm thấy dự án' for a project that does not exist", async () => {
    show("7d51f000-0000-4000-8000-00000000ffff");
    expect(await screen.findByText("Không tìm thấy dự án", undefined, WAIT)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Về danh sách dự án" })).toHaveAttribute(
      "href",
      "/design/projects",
    );
  });

  it("asks a visitor to sign in", async () => {
    signOut();
    show("7d51f000-0000-4000-8000-00000000ffff");
    expect(await screen.findByText("Đăng nhập để bắt đầu thiết kế")).toBeInTheDocument();
  });

  it("shows a skeleton before the first read", () => {
    show("7d51f000-0000-4000-8000-00000000ffff");
    expect(screen.getByRole("status", { name: "Đang tải dự án" })).toBeInTheDocument();
  });
});

describe("OpenRoundBanner", () => {
  const round = {
    id: "7d51f000-0000-4000-8000-0000000000a1",
    designIds: [draft, returned, pending],
    openedAt: "2026-11-11T08:30:00Z",
  };
  const designsWith = (...statuses: Design["status"][]) =>
    [draft, returned, pending].map((id, i) => ({ id, status: statuses[i]! }) as Design);

  it("says how many designs still wait, and since when, while the designs are not read", () => {
    renderWithProviders(<OpenRoundBanner round={round} designs={undefined} />);
    expect(screen.getByText(/^Lượt duyệt gửi lúc .+: còn 3 bản đang chờ\.$/)).toBeInTheDocument();
  });

  it("counts only the round's designs that are still PENDING_REVIEW", () => {
    renderWithProviders(
      <OpenRoundBanner
        round={round}
        designs={designsWith("APPROVED", "PENDING_REVIEW", "DRAFT")}
      />,
    );
    expect(screen.getByText(/: còn 1 bản đang chờ\.$/)).toBeInTheDocument();
  });

  it("does not count a design of the project outside the round", () => {
    const extra = { id: "other", status: "PENDING_REVIEW" } as Design;
    renderWithProviders(
      <OpenRoundBanner
        round={round}
        designs={[...designsWith("APPROVED", "APPROVED", "PENDING_REVIEW"), extra]}
      />,
    );
    expect(screen.getByText(/: còn 1 bản đang chờ\.$/)).toBeInTheDocument();
  });

  it("renders nothing without an open round", () => {
    const { container } = renderWithProviders(<OpenRoundBanner round={null} designs={undefined} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("MockReviewPanel on the project page", () => {
  it("Xóa dữ liệu mock empties the page it stands on: the project is gone, not kept cached", async () => {
    const user = userEvent.setup();
    const project = await createProject({ name: "Bộ sắp mất" });
    await addDesignToProject(project.id, draft);
    show(project.id);
    await screen.findByRole("heading", { name: "Bộ sắp mất" }, WAIT);

    await user.click(
      await screen.findByRole("button", { name: "Giả lập người duyệt thiết kế" }, WAIT),
    );
    await user.click(await screen.findByRole("button", { name: "Xóa dữ liệu mock" }));
    await user.click(await screen.findByRole("button", { name: "Xóa hết" }));

    expect(await screen.findByText("Không tìm thấy dự án", undefined, WAIT)).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Bộ sắp mất" })).not.toBeInTheDocument();
  });
});
