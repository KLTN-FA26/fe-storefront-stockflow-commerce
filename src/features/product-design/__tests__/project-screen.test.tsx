import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { OnUrlUpdateFunction } from "nuqs/adapters/testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { registerMockRoute } from "@/lib/api/mock-adapter";
import { MOCK_DESIGN_IDS } from "@/lib/api/mock-fixtures/design-seed";
import { toast } from "@/components/shared/Toast";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import {
  addDesignToProject,
  addProjectQuoteLines,
  archiveProject,
  createProject,
  listProjectQuoteRequests,
} from "../api";
import { ProjectScreen } from "../components/project-screen";
import type { DesignableCatalogue } from "../components/new-design-dialog";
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

/** The project menu ("⋯"): what is done to the project now and then. */
const MORE = "Thao tác khác với dự án";
const ADD = "Thêm bản thiết kế";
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

const show = (projectId: string, over: Partial<Parameters<typeof ProjectScreen>[0]> = {}) =>
  renderWithProviders(<ProjectScreen projectId={projectId} catalogue={catalogue} {...over} />);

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
    const list = await screen.findByRole("list", { name: "Các bản trong dự án" }, WAIT);
    expect(
      within(list)
        .getAllByRole("heading", { level: 3 })
        .map((heading) => heading.textContent)
        .toSorted(),
    ).toEqual([n.draft, n.pending].toSorted());
    expect(within(await cardOf(n.draft)).getByText("Bản nháp")).toBeInTheDocument();
    expect(within(await cardOf(n.pending)).getByText("Đang duyệt kỹ thuật")).toBeInTheDocument();
    // One more is asked for beside the name, once: not at the end of the designs.
    expect(screen.getAllByRole("button", { name: ADD })).toHaveLength(1);
  });

  it("locks 'Chuyển dự án' for a design under review, with the reason, and moves a draft to another project", async () => {
    const project = await projectWith(draft, pending);
    await createProject({ name: "Bộ ly quán Lan" });
    const n = await names();
    show(project.id);

    // Moving is in each design's "more" menu, and says there why it is not to be had.
    const pendingCard = within(await cardOf(n.pending));
    await userEvent.click(pendingCard.getByRole("button", { name: /Thao tác khác/ }));
    const locked = await screen.findByRole("menuitem", { name: /Chuyển .* sang dự án khác/ });
    expect(locked).toHaveAttribute("aria-disabled", "true");
    expect(locked).toHaveAccessibleDescription("Bản đang chờ duyệt, chưa thể chuyển dự án");
    await userEvent.keyboard("{Escape}");
    // The old way out is gone: a design always belongs to a project (BR-23.4).
    expect(screen.queryByRole("button", { name: /khỏi dự án/ })).toBeNull();

    const draftCard = within(await cardOf(n.draft));
    await userEvent.click(draftCard.getByRole("button", { name: /Thao tác khác/ }));
    await userEvent.click(
      await screen.findByRole("menuitem", { name: /Chuyển .* sang dự án khác/ }),
    );
    const dialog = within(await screen.findByRole("dialog", undefined, WAIT));
    // The other projects, by the goods they hold: never the one the design is in.
    const target = await dialog.findByRole("radio", { name: "Chọn dự án Bộ ly quán Lan" }, WAIT);
    expect(dialog.getAllByRole("radio")).toHaveLength(1);
    expect(dialog.getByRole("button", { name: "Chuyển" })).toBeDisabled(); // none chosen yet
    await userEvent.click(target);
    const success = vi.spyOn(toast, "success");
    await userEvent.click(dialog.getByRole("button", { name: "Chuyển sang Bộ ly quán Lan" }));
    await waitFor(() =>
      expect(success).toHaveBeenCalledWith(`Đã chuyển “${n.draft}” sang dự án Bộ ly quán Lan`),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull(), WAIT);
    await waitFor(() => expect(screen.queryByRole("heading", { name: n.draft })).toBeNull(), WAIT);
    expect(await cardOf(n.pending)).toBeInTheDocument();
  });

  it("moves designs of another project into this one; one under review is not listed (BR-23.4)", async () => {
    const other = await createProject({ name: "Bộ ly quán Lan" });
    await addDesignToProject(other.id, draft);
    await addDesignToProject(other.id, pending);
    const project = await projectWith();
    const n = await names();
    show(project.id);

    await userEvent.click(
      await screen.findByRole("button", { name: "Chuyển bản có sẵn vào đây" }, WAIT),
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
  });

  it("leaves 'Đóng dự án' out while a design is under review, and shows no state of the whole project", async () => {
    const project = await projectWith(draft, pending);
    show(project.id);
    await screen.findByRole("list", { name: "Các bản trong dự án" }, WAIT);
    // Two designs at two places: the project has no step of its own to name (owner, 27/12/2026).
    expect(screen.queryByRole("list", { name: "Các bước của dự án" })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: MORE }));
    expect(
      await screen.findByRole("menuitem", { name: "Chuyển bản có sẵn vào" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: "Đóng dự án" })).toBeNull();
  });

  it("gives each design its own step: what waits for the customer first, none for one we review", async () => {
    const project = await projectWith(approved, pending, draft, returned);
    const n = await names();
    show(project.id);
    const list = await screen.findByRole("list", { name: "Các bản trong dự án" }, WAIT);
    expect(
      within(list)
        .getAllByRole("heading", { level: 3 })
        .map((heading) => heading.textContent),
    ).toEqual([n.returned, n.draft, n.approved, n.pending]);
    const step = (label: string, name: string) => ({ name: `${label}: ${name}` });
    expect(within(list).getByRole("link", step("Sửa bản này", n.returned))).toHaveAttribute(
      "href",
      `/design/${returned}`,
    );
    expect(within(list).getByRole("link", step("Thiết kế tiếp", n.draft))).toHaveAttribute(
      "href",
      `/design/${draft}`,
    );
    expect(
      await within(list).findByRole("button", step("Xin báo giá", n.approved), WAIT),
    ).toBeInTheDocument();
    expect(within(list).queryByRole("link", { name: new RegExp(`: ${n.pending}$`) })).toBeNull();
  });

  it("asks a quote for one design from its tile, which from then on leads to the request", async () => {
    const project = await projectWith(draft, approved);
    const n = await names();
    show(project.id);
    const card = within(await cardOf(n.approved));
    await userEvent.click(
      await card.findByRole("button", { name: `Xin báo giá: ${n.approved}` }, WAIT),
    );
    const dialog = within(await screen.findByRole("dialog", { name: "Yêu cầu báo giá" }));
    await userEvent.type(await dialog.findByLabelText(/^Số thùng của /, undefined, WAIT), "40");
    await userEvent.click(dialog.getByRole("button", { name: "Gửi yêu cầu" }));
    await userEvent.click(await dialog.findByRole("button", { name: "Đóng" }, WAIT));

    const [request] = await listProjectQuoteRequests(project.id);
    expect(
      await card.findByRole("link", { name: `Xem yêu cầu: ${n.approved}` }, WAIT),
    ).toHaveAttribute("href", `/account/quotes/requests/${project.id}/${request!.id}`);
    expect(card.getByText(/^Đang chờ báo giá, gửi yêu cầu ngày /)).toBeInTheDocument();
    // The project's page is for drawing: no slip, no progress of the request on it.
    expect(screen.queryByRole("region", { name: "Yêu cầu báo giá" })).toBeNull();
  });

  it("leads to the quote of a design that has one, and still asks for one that has none", async () => {
    const project = await projectWith(approved);
    const quoteId = "5a1e0000-0000-4000-8000-000000000001";
    const other = "7d51f000-0000-4000-8000-0000000000d9";
    const { request } = await addProjectQuoteLines(project.id, {
      lines: [{ designId: approved, cartons: 10 }],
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
            closedOutcome: "QUOTED",
            quoteId,
            quoteNumber: "QT-001",
            lines: request.lines.map((line) => ({
              ...line,
              alreadyOn: [{ where: "QUOTE", quoteId, number: "QT-001", cartons: 10 }],
            })),
          },
        ],
      },
    }));
    // A second approved design beside it, which no quote names.
    backend.get.mockRestore();
    const real = api.get.bind(api);
    backend.get = vi.spyOn(api, "get").mockImplementation(async (url, ...rest) => {
      const answer = await real(url, ...rest);
      if (url !== `/design-projects/${project.id}`) return answer;
      const held = (answer as { data: { designs: { id: string }[] } }).data;
      return {
        ...answer,
        data: {
          ...held,
          designs: [...held.designs, { ...held.designs[0]!, id: other, name: "Túi kraft" }],
        },
      };
    });
    const n = await names();
    show(project.id, {
      quoteStates: new Map([
        [quoteId, { label: "Chờ Quý khách trả lời", waits: true, until: "07/01/2027" }],
      ]),
    });
    expect(
      await screen.findByRole("link", { name: `Xem báo giá: ${n.approved}` }, WAIT),
    ).toHaveAttribute("href", `/account/quotes/${quoteId}`);
    expect(
      screen.getByText("Báo giá QT-001 chờ Quý khách trả lời, hiệu lực đến 07/01/2027"),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Xin báo giá: Túi kraft" })).toBeInTheDocument();
  });

  it.each([
    ["PRICING", "is still being priced", true],
    ["QUOTE", "is on a quote already", false],
  ])("on %s: asks one more quote for a design that %s: %s", async (where, _, offered) => {
    const project = await projectWith(approved);
    const { request } = await addProjectQuoteLines(project.id, {
      lines: [{ designId: approved, cartons: 10 }],
    });
    const places = [{ where, quoteId: null, number: null, cartons: 10 }];
    registerMockRoute("GET", "/design-projects/:id/quote-requests", () => ({
      status: 200,
      headers: {},
      data: {
        success: true,
        data: [
          {
            ...request,
            status: "CLOSED",
            closedOutcome: "QUOTED",
            lines: request.lines.map((line) => ({ ...line, alreadyOn: places })),
          },
        ],
      },
    }));
    const n = await names();
    show(project.id);
    const card = within(await cardOf(n.approved));
    // The step follows what was asked; asking again is told apart from it.
    expect(
      await card.findByRole("link", { name: `Xem yêu cầu: ${n.approved}` }, WAIT),
    ).toBeInTheDocument();
    await userEvent.click(card.getByRole("button", { name: `Thao tác khác với ${n.approved}` }));
    await screen.findByRole("menuitem", { name: `Tạo bản sửa ${n.approved}` });
    const more = screen.queryByRole("menuitem", { name: `Xin thêm báo giá: ${n.approved}` });
    if (!offered) {
      expect(more).toBeNull();
      return;
    }
    await userEvent.click(more!);
    const dialog = within(await screen.findByRole("dialog", { name: "Yêu cầu báo giá" }));
    expect(await dialog.findByLabelText(/^Số thùng của /, undefined, WAIT)).toBeInTheDocument();
  });

  it("offers no ask while the requests cannot be read, and says so with a retry", async () => {
    const project = await projectWith(approved);
    const n = await names();
    backend.get.mockRestore();
    const real = api.get.bind(api);
    let failing = true;
    backend.get = vi
      .spyOn(api, "get")
      .mockImplementation((url, ...rest) =>
        String(url).endsWith("/quote-requests") && failing
          ? Promise.reject(new ApiError(400, "BAD_REQUEST", "x"))
          : real(url, ...rest),
      );
    show(project.id);
    const ask = { name: `Xin báo giá: ${n.approved}` };
    expect(
      await screen.findByText("Chưa tải được tình trạng báo giá", undefined, WAIT),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", ask)).toBeNull();
    failing = false;
    await userEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(await screen.findByRole("button", ask, WAIT)).toBeInTheDocument();
  });

  it("opens the project's quote request at once when reached by 'Xin báo giá' (?ask=quote, K3)", async () => {
    const project = await projectWith(approved);
    show(project.id, { ask: { what: "quote" } });
    const dialog = await screen.findByRole("dialog", undefined, WAIT);
    expect(within(dialog).getByRole("heading", { name: "Yêu cầu báo giá" })).toBeInTheDocument();
  });

  it("opens the choice of a product at once when reached from an empty project's shelf (?ask=design)", async () => {
    const project = await projectWith();
    show(project.id, { ask: { what: "design" } });
    const dialog = await screen.findByRole("dialog", undefined, WAIT);
    expect(
      await within(dialog).findByRole(
        "radio",
        { name: "Ly giấy 2 lớp 12oz (CUP-PAPER-12OZ-WHT)" },
        WAIT,
      ),
    ).toBeInTheDocument();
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
    expect(await screen.findByText(/^Đã đóng ngày /, undefined, WAIT)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: MORE })).toBeNull();
  });

  it("starts a new design in the project: the new-design flow carries the project id", async () => {
    const project = await projectWith();
    show(project.id);
    await userEvent.click(
      await screen.findByRole("button", { name: "Chọn sản phẩm để bắt đầu" }, WAIT),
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
    expect(screen.queryByRole("button", { name: ADD })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: MORE }));
    expect(await screen.findByRole("menuitem", { name: "Đóng dự án" })).toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: "Chuyển bản có sẵn vào" })).toBeNull();
  }, 60000);

  it("hides every add, create and submit control in a closed project", async () => {
    const project = await projectWith(draft, returned);
    await archiveProject(project.id, { version: 0 });
    const n = await names();
    show(project.id);

    expect(await screen.findByText(/^Đã đóng ngày /, undefined, WAIT)).toBeInTheDocument();
    expect(await cardOf(n.draft)).toBeInTheDocument();
    for (const name of [ADD, MORE, "Gửi duyệt"]) {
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
    const box = screen.getByRole("textbox", { name: "Mô tả (không bắt buộc)" });
    await user.clear(box);
    await user.type(box, "Mô tả đã sửa");
    await user.click(screen.getByRole("button", { name: "Lưu" }));
    expect(await screen.findByText("Mô tả đã sửa", undefined, WAIT)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Sửa tên và mô tả dự án" }));
    await user.clear(screen.getByRole("textbox", { name: "Mô tả (không bắt buộc)" }));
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

  it("shows the goods a project with no design can start on, each one step from the design tool", async () => {
    const project = await projectWith();
    show(project.id);
    expect(
      await screen.findByRole("heading", { name: "Chưa có bản thiết kế" }, WAIT),
    ).toBeInTheDocument();
    const goods = within(await screen.findByRole("list", { name: "Sản phẩm in được" }, WAIT));
    expect(goods.getByRole("link", { name: /^Ly giấy 2 lớp 12 oz/ })).toHaveAttribute(
      "href",
      `/design/new?variant=cup-paper-12oz-wht&project=${project.id}`,
    );
  });

  it("keeps the pictures and texts the designs share on a tab of its own, which its address opens", async () => {
    const onUrlUpdate = vi.fn<OnUrlUpdateFunction>();
    const project = await projectWith(draft);
    renderWithProviders(<ProjectScreen projectId={project.id} catalogue={catalogue} />, {
      onUrlUpdate,
    });
    await screen.findByRole("list", { name: "Các bản trong dự án" }, WAIT);
    const tab = (name: string) => screen.getByRole("button", { name });
    expect(tab("Bản thiết kế")).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(tab("Thư viện"));
    expect(tab("Thư viện")).toHaveAttribute("aria-pressed", "true");
    expect(onUrlUpdate.mock.calls.at(-1)![0].searchParams.get("view")).toBe("library");
    expect(await screen.findByRole("region", { name: "Thư viện dự án" }, WAIT)).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Các bản trong dự án" })).toBeNull();
  });

  it("opens on the library where its address says so", async () => {
    const project = await projectWith(draft);
    renderWithProviders(<ProjectScreen projectId={project.id} catalogue={catalogue} />, {
      searchParams: "?view=library",
    });
    expect(await screen.findByRole("region", { name: "Thư viện dự án" }, WAIT)).toBeInTheDocument();
  });

  it("says 'Không tìm thấy dự án' for a project that does not exist", async () => {
    show("7d51f000-0000-4000-8000-00000000ffff");
    expect(await screen.findByText("Không tìm thấy dự án", undefined, WAIT)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Xem các dự án" })).toHaveAttribute(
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
