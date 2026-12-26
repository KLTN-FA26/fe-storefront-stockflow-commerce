import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { OnUrlUpdateFunction } from "nuqs/adapters/testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MOCK_DESIGN_IDS } from "@/lib/api/mock-fixtures/design-seed";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { ApiError } from "@/lib/api/error";
import { addDesignToProject } from "../api";
import { describeDesignError } from "../errors";
import { ProjectListScreen } from "../components/project-list-screen";
import { designBackend, type DesignBackend } from "./design-backend";
import { everythingSeen } from "./seen";

const env = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: env.push }),
  usePathname: () => "/design/projects",
}));

let backend: DesignBackend;
beforeEach(async () => {
  env.push.mockReset();
  everythingSeen();
  signIn();
  backend = await designBackend();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  signOut();
});

const FIRST_READ = { timeout: 3000 } as const;

const render = (searchParams = "", onUrlUpdate?: OnUrlUpdateFunction) =>
  renderWithProviders(<ProjectListScreen />, {
    searchParams,
    ...(onUrlUpdate ? { onUrlUpdate } : {}),
  });

const idOf = (created: unknown) => (created as { data: { id: string } }).data.id;

const makeProjects = (count: number) =>
  Promise.all(
    Array.from({ length: count }, (_, i) =>
      backend.post("/design-projects", { name: `Dự án ${i + 1}`, description: "Bộ ly" }),
    ),
  );

describe("ProjectListScreen", () => {
  it("asks a signed-out visitor to sign in", async () => {
    signOut();
    render();
    expect(await screen.findByText("Đăng nhập để bắt đầu thiết kế")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Đăng nhập" })).toHaveAttribute(
      "href",
      `/login?next=${encodeURIComponent("/design/projects")}`,
    );
  });

  it("shows a project by its name and link; an empty one says how it begins", async () => {
    const [created] = await makeProjects(1);
    render();
    const list = await screen.findByRole("list", { name: "Danh sách dự án" }, FIRST_READ);
    const item = within(within(list).getByRole("listitem"));
    expect(item.getByRole("heading", { name: "Dự án 1" })).toBeInTheDocument();
    const id = idOf(created);
    expect(item.getByRole("link", { name: "Dự án 1" })).toHaveAttribute(
      "href",
      `/design/projects/${id}`,
    );
    expect(await item.findByText("Chưa có bản thiết kế", undefined, FIRST_READ)).toBeVisible();
    // The tab says whether the project is open; the shelf does not repeat it.
    expect(item.queryByText("Đang dùng")).not.toBeInTheDocument();
    expect(item.getByRole("link", { name: "Chọn sản phẩm để bắt đầu: Dự án 1" })).toHaveAttribute(
      "href",
      `/design/projects/${id}?ask=design`,
    );
  });

  it("reads a project's designs only once it comes near the window", async () => {
    vi.unstubAllGlobals();
    await makeProjects(1);
    render();
    await screen.findByRole("list", { name: "Danh sách dự án" }, FIRST_READ);
    await new Promise((resolve) => setTimeout(resolve, 300));
    const asked = backend.get.mock.calls.map(([url]) => url);
    expect(asked.filter((url) => /quote-requests|design-projects\/[^/]+$/.test(url))).toEqual([]);
  });

  it("tells how many designs stand where, and no state of the whole project", async () => {
    const [created] = await makeProjects(1);
    const { draft, returned, approved, pending } = MOCK_DESIGN_IDS;
    for (const id of [draft, returned, approved, pending])
      await addDesignToProject(idOf(created), id);
    // What was asked and quoted has its place among the orders: the list does not even read it.
    backend.get.mockClear();
    render();
    const list = await screen.findByRole("list", { name: "Danh sách dự án" }, FIRST_READ);
    const item = within(within(list).getByRole("listitem"));
    expect(await item.findByText("1 bản cần sửa", undefined, FIRST_READ)).toBeInTheDocument();
    for (const said of ["1 bản nháp", "1 bản đang duyệt", "1 bản đã duyệt"])
      expect(item.getByText(said)).toBeInTheDocument();
    expect(item.queryByText(/báo giá/i)).toBeNull();
    expect(item.getAllByRole("link")).toHaveLength(1);
    const asked = backend.get.mock.calls.map(([url]) => String(url));
    expect(asked.filter((url) => url.endsWith("/quote-requests"))).toEqual([]);
  });

  it("says since when a project is closed, and offers no first product in an empty one", async () => {
    const [created] = await makeProjects(1);
    await backend.post(`/design-projects/${idOf(created)}/archive`, { version: 0 });
    render("?tab=archived");
    const list = await screen.findByRole("list", { name: "Danh sách dự án" }, FIRST_READ);
    const item = within(within(list).getByRole("listitem"));
    expect(item.getByText(/^Đã đóng ngày \d{2}\/\d{2}\/\d{4}$/)).toBeInTheDocument();
    expect(item.getAllByRole("link")).toHaveLength(1);
  });

  it("shows the skeleton before the first read", () => {
    render();
    expect(screen.getByRole("status", { name: "Đang tải danh sách dự án" })).toBeInTheDocument();
  });

  it("shows an alert and Thử lại on a server error, and the retry recovers", async () => {
    await makeProjects(1);
    // A 5xx is retried twice (retryTransient, 1 s then 2 s) before the error shows.
    for (let i = 0; i < 3; i += 1) {
      backend.get.mockRejectedValueOnce(new ApiError(500, "INTERNAL_ERROR", "boom"));
    }
    render();
    expect(
      await screen.findByText("Chưa tải được danh sách dự án", {}, { timeout: 8000 }),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(await screen.findByRole("heading", { name: "Dự án 1" }, FIRST_READ)).toBeInTheDocument();
    expect(screen.queryByText("Chưa tải được danh sách dự án")).not.toBeInTheDocument();
  }, 20000);

  it("does not show the cards of the other tab while a tab loads", async () => {
    const [first] = await makeProjects(2);
    const id = idOf(first);
    await backend.post(`/design-projects/${id}/archive`, { version: 0 });
    render();
    await screen.findByRole("list", { name: "Danh sách dự án" }, FIRST_READ);
    await userEvent.click(screen.getByRole("button", { name: "Đã đóng" }));
    expect(screen.queryByRole("list", { name: "Danh sách dự án" })).not.toBeInTheDocument();
    expect(screen.getByRole("status", { name: "Đang tải danh sách dự án" })).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Dự án 1" }, FIRST_READ)).toBeInTheDocument();
  });

  it("says which of the two views is open", async () => {
    render("?tab=archived");
    expect(await screen.findByRole("button", { name: "Đã đóng" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: "Đang dùng" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  it("goes back to page 1 when the tab changes", async () => {
    await makeProjects(13);
    const onUrlUpdate = vi.fn<OnUrlUpdateFunction>();
    render("?page=2", onUrlUpdate);
    await screen.findByRole("list", { name: "Danh sách dự án" }, FIRST_READ);
    await userEvent.click(screen.getByRole("button", { name: "Đã đóng" }));
    await waitFor(() => expect(onUrlUpdate).toHaveBeenCalled());
    const last = onUrlUpdate.mock.calls.at(-1)![0];
    expect(last.searchParams.get("tab")).toBe("archived");
    expect(last.searchParams.has("page")).toBe(false);
  });

  it("keeps the tab and the page in the URL", async () => {
    await makeProjects(13);
    const onUrlUpdate = vi.fn<OnUrlUpdateFunction>();
    render("", onUrlUpdate);
    await screen.findByRole("list", { name: "Danh sách dự án" }, FIRST_READ);
    await userEvent.click(await screen.findByRole("button", { name: "Trang sau" }));
    await waitFor(() => expect(onUrlUpdate).toHaveBeenCalled());
    expect(onUrlUpdate.mock.calls.at(-1)![0].searchParams.get("page")).toBe("2");
  });

  it("explains what a project is for when there is none", async () => {
    render();
    expect(
      await screen.findByText("Quý khách chưa có dự án nào", {}, FIRST_READ),
    ).toBeInTheDocument();
    expect(screen.getByText(/^Gom các bản thiết kế/)).toBeInTheDocument();
  });

  it("tells an empty Đã đóng tab apart from having no project", async () => {
    await makeProjects(1);
    render("?tab=archived");
    expect(
      await screen.findByText("Chưa có dự án nào đã đóng", {}, FIRST_READ),
    ).toBeInTheDocument();
    expect(screen.queryByText("Quý khách chưa có dự án nào")).not.toBeInTheDocument();
  });

  describe("Tạo dự án", () => {
    async function openDialog() {
      render();
      await userEvent.click(await screen.findByRole("button", { name: "Tạo dự án" }));
      return screen.findByRole("dialog");
    }

    it("marks the name as required with a red asterisk and the optional description in words (S01-14)", async () => {
      const dialog = await openDialog();
      const name = within(dialog).getByLabelText("Tên dự án");
      expect(name).toHaveAttribute("aria-required", "true");
      expect(document.querySelector(`label[for="${name.id}"]`)).toHaveClass(
        "after:content-['*']",
        "after:text-danger",
      );
      expect(within(dialog).getByLabelText("Mô tả (không bắt buộc)")).not.toHaveAttribute(
        "aria-required",
      );
    });

    it("refuses an empty name", async () => {
      const dialog = await openDialog();
      await userEvent.click(within(dialog).getByRole("button", { name: "Tạo dự án" }));
      expect(await within(dialog).findByText("Hãy đặt tên cho dự án")).toBeInTheDocument();
      expect(env.push).not.toHaveBeenCalled();
    });

    it("refuses a name of more than 200 characters", async () => {
      const dialog = await openDialog();
      await userEvent.click(within(dialog).getByLabelText("Tên dự án"));
      await userEvent.paste("a".repeat(201));
      await userEvent.click(within(dialog).getByRole("button", { name: "Tạo dự án" }));
      expect(await within(dialog).findByText("Tên tối đa 200 ký tự")).toBeInTheDocument();
      expect(env.push).not.toHaveBeenCalled();
    });

    it("keeps the button disabled while the project is being made", async () => {
      const dialog = await openDialog();
      backend.post.mockImplementationOnce(() => new Promise(() => undefined));
      await userEvent.type(within(dialog).getByLabelText("Tên dự án"), "Bộ ly quán Hoa");
      await userEvent.click(within(dialog).getByRole("button", { name: "Tạo dự án" }));
      const busy = await within(dialog).findByRole("button", { name: "Đang tạo..." });
      expect(busy).toBeDisabled();
      await userEvent.click(busy);
      expect(backend.post).toHaveBeenCalledTimes(1);
      expect(env.push).not.toHaveBeenCalled();
    });

    it("shows why a refused create failed and does not open anything", async () => {
      const dialog = await openDialog();
      const error = new ApiError(422, "PROJECT_ARCHIVED", "x");
      backend.post.mockRejectedValueOnce(error);
      await userEvent.type(within(dialog).getByLabelText("Tên dự án"), "Bộ ly quán Hoa");
      await userEvent.click(within(dialog).getByRole("button", { name: "Tạo dự án" }));
      expect(await within(dialog).findByText(describeDesignError(error))).toBeInTheDocument();
      expect(env.push).not.toHaveBeenCalled();
      expect(within(dialog).getByRole("button", { name: "Tạo dự án" })).toBeEnabled();
    });

    it("puts a field error of the server on the name", async () => {
      const dialog = await openDialog();
      backend.post.mockRejectedValueOnce(
        new ApiError(422, "VALIDATION_FAILED", "x", { name: "Tên đã được dùng" }),
      );
      await userEvent.type(within(dialog).getByLabelText("Tên dự án"), "Bộ ly quán Hoa");
      await userEvent.click(within(dialog).getByRole("button", { name: "Tạo dự án" }));
      expect(await within(dialog).findByText("Tên đã được dùng")).toBeInTheDocument();
    });

    it("creates the project and opens it", async () => {
      const dialog = await openDialog();
      await userEvent.type(within(dialog).getByLabelText("Tên dự án"), "Bộ ly quán Hoa");
      await userEvent.click(within(dialog).getByRole("button", { name: "Tạo dự án" }));
      await waitFor(() => expect(env.push).toHaveBeenCalledTimes(1), FIRST_READ);
      expect(env.push).toHaveBeenCalledWith(expect.stringMatching(/^\/design\/projects\/.+/));
    });
  });
});
