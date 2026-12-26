import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { ReorderScreen, type ReorderProjectAction } from "../components/reorder-screen";
import { blockedReasonText, requestableLines, reorderProjectSchema } from "../reorder-draft";
import { reorderItems } from "../reorder-items";
import { beOrder } from "./fixtures";

import type { Order } from "../types";

const ORDER = "0e380000-0000-4000-8000-000000000201";
const line = (over: Record<string, unknown>) => ({
  sku: "CUP-A",
  designName: "Ly quán A",
  designId: "d-1",
  cartons: 14,
  unitsPerCarton: 1000,
  requestable: true,
  blockedReason: null,
  ...over,
});
const draft = {
  orderId: ORDER,
  deliveryAddressId: "addr-1",
  desiredBatchCount: 2,
  projects: [
    {
      projectId: "p-1",
      projectName: "Quán A",
      projectStatus: "ACTIVE",
      lines: [
        line({}),
        line({
          sku: "CUP-B",
          designName: "Ly cũ",
          designId: "d-2",
          requestable: false,
          blockedReason: "DESIGN_NOT_APPROVED",
        }),
      ],
    },
    {
      projectId: "p-2",
      projectName: "Quán B",
      projectStatus: "ACTIVE",
      lines: [line({ sku: "BAG-C", designName: "Túi B", designId: "d-3", cartons: 5 })],
    },
  ],
  withoutProject: [
    line({
      sku: "LID-1",
      designName: null,
      designId: null,
      requestable: false,
      blockedReason: "NO_DESIGN",
    }),
  ],
};

/** The same order as its own page reads it: the products, the pictures and the total of last time. */
const order = {
  ...beOrder,
  orderId: ORDER,
  total: 65059200,
  lines: [
    {
      ...beOrder.lines[0],
      sku: "CUP-A",
      quantity: 14000,
      cartons: 14,
      unitsPerCarton: 1000,
      productName: "Ly giấy 2 lớp",
      variantName: "12 oz",
      designName: "Ly quán A",
      previewUrl: "https://files.example/ly-a.webp",
    },
    {
      ...beOrder.lines[1],
      sku: "LID-1",
      quantity: 4000,
      cartons: 4,
      unitsPerCarton: 1000,
      productName: "Nắp nhựa",
      variantName: "90 mm",
    },
  ],
};

/** The draft, and the order beside it; without the order the API answers 404 for it, as it may. */
function backend(given: unknown = draft, known: unknown = null) {
  return vi.spyOn(api, "get").mockImplementation((url: string) => {
    if (url === `/orders/me/${ORDER}/reorder-draft`) {
      return given instanceof Error ? Promise.reject(given) : Promise.resolve({ data: given });
    }
    return url === `/orders/me/${ORDER}` && known
      ? Promise.resolve({ data: known })
      : Promise.reject(new ApiError(404, "NOT_FOUND", url));
  });
}

/** The quote form stand-in: says what it was handed and sends on a click. */
function action(a: ReorderProjectAction) {
  return (
    <button type="button" data-current={a.current} onClick={a.onSent}>
      {`Gửi ${a.project.projectName}: ${a.lines.map((l) => `${l.designId}×${l.cartons}`).join(",")} · ${a.deliveryAddressId} · ${a.desiredBatchCount}`}
    </button>
  );
}

beforeEach(() => signIn());
afterEach(() => {
  vi.restoreAllMocks();
  signOut();
});

describe("ReorderScreen (HOP-DONG-API-B §B6)", () => {
  it("hands each project its requestable lines, lists the blocked ones with why, and steps through the projects", async () => {
    const get = backend();
    renderWithProviders(<ReorderScreen orderId={ORDER} renderProjectAction={action} />);

    const first = await screen.findByRole("button", { name: "Gửi Quán A: d-1×14 · addr-1 · 2" });
    expect(first).toHaveAttribute("data-current", "true");
    expect(screen.getByRole("button", { name: /Gửi Quán B/ })).toHaveAttribute(
      "data-current",
      "false",
    );
    expect(get).toHaveBeenCalledWith(`/orders/me/${ORDER}/reorder-draft`, expect.anything());
    expect(screen.getByText("Thiết kế chưa được duyệt")).toBeInTheDocument();
    expect(
      within(screen.getByRole("region", { name: "Hàng không thuộc dự án" })).getByText(
        "Hàng không in theo thiết kế",
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Chat tư vấn" })).toHaveAttribute(
      "href",
      `/chat/new?kind=ORDER&id=${ORDER}`,
    );

    await userEvent.click(first);
    const done = within(screen.getByRole("region", { name: "Quán A" }));
    expect(done.getByText("Đã gửi")).toBeInTheDocument();
    // What was asked stays as it was asked, and its answer comes in the project's chat.
    expect(done.getByRole("button", { name: "Tăng số lượng" })).toBeDisabled();
    // The request is followed among the quotes, never in the design project (owner, 27/12/2026).
    expect(done.getByRole("link", { name: "Xem yêu cầu báo giá" })).toHaveAttribute(
      "href",
      expect.stringMatching(/^\/account\/quotes\?projectId=/),
    );
    expect(done.getByRole("link", { name: "Mở chat của dự án" })).toHaveAttribute(
      "href",
      "/chat/new?kind=DESIGN_PROJECT&id=p-1",
    );
    expect(screen.getByRole("button", { name: /Gửi Quán B/ })).toHaveAttribute(
      "data-current",
      "true",
    );
    await userEvent.click(screen.getByRole("button", { name: /Gửi Quán B/ }));
    expect(await screen.findByText("Đã gửi hết yêu cầu báo giá.")).toBeInTheDocument();
  });

  it("asks for the cartons of this time, and leaves out what is not wanted", async () => {
    backend();
    renderWithProviders(<ReorderScreen orderId={ORDER} renderProjectAction={action} />);
    const project = within(await screen.findByRole("region", { name: "Quán A" }));
    const slip = within(project.getByRole("region", { name: "Yêu cầu báo giá" }));

    await userEvent.click(project.getByRole("button", { name: "Tăng số lượng" }));
    expect(project.getByRole("button", { name: /^Gửi Quán A: d-1×15 / })).toBeInTheDocument();
    expect(slip.getByText("15 thùng (15.000 cái)")).toBeInTheDocument();
    // Another project keeps the cartons of last time.
    expect(screen.getByRole("button", { name: /^Gửi Quán B: d-3×5 / })).toBeInTheDocument();

    await userEvent.click(project.getByRole("button", { name: "Không đặt Ly quán A" }));
    expect(slip.getByText("Chưa có mặt hàng nào.")).toBeInTheDocument();
    expect(project.queryByRole("button", { name: /^Gửi Quán A/ })).not.toBeInTheDocument();

    await userEvent.click(project.getByRole("button", { name: "Đặt 14 thùng Ly quán A" }));
    expect(project.getByRole("button", { name: /^Gửi Quán A: d-1×14 / })).toBeInTheDocument();
  });

  it("shows the goods as the order knows them, with what it came to last time", async () => {
    backend(draft, order);
    renderWithProviders(<ReorderScreen orderId={ORDER} renderProjectAction={action} />);

    expect(await screen.findByText("Đơn cũ")).toBeInTheDocument();
    expect(screen.getByText(/65\.059\.200/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Đơn SO-20260907-000431" })).toHaveAttribute(
      "href",
      `/account/orders/${ORDER}`,
    );
    expect(
      within(screen.getByRole("region", { name: "Quán A" })).getByText("Ly giấy 2 lớp (12 oz)"),
    ).toBeInTheDocument();
    // Plain goods have no design to be called by: their product names them, not their code.
    expect(
      within(screen.getByRole("region", { name: "Hàng không thuộc dự án" })).getByText(
        "Nắp nhựa (90 mm)",
      ),
    ).toBeInTheDocument();
  });

  it("goes on without the order itself: only its pictures and its total are missing", async () => {
    const get = backend();
    renderWithProviders(<ReorderScreen orderId={ORDER} renderProjectAction={action} />);

    expect(await screen.findByRole("button", { name: /^Gửi Quán A/ })).toBeEnabled();
    await waitFor(() => expect(get).toHaveBeenCalledWith(`/orders/me/${ORDER}`, expect.anything()));
    expect(screen.queryByText("Đơn cũ")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Về đơn hàng" })).toBeInTheDocument();
  });

  it("says when nothing can be ordered again, and when the order cannot be read", async () => {
    backend({
      ...draft,
      projects: [
        {
          ...draft.projects[0],
          lines: [line({ requestable: false, blockedReason: "SKU_NOT_ACTIVE" })],
        },
      ],
    });
    const { unmount } = renderWithProviders(
      <ReorderScreen orderId={ORDER} renderProjectAction={action} />,
    );
    expect(await screen.findByText("Không có mặt hàng nào đặt lại được.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Gửi/ })).not.toBeInTheDocument();
    unmount();

    backend(new ApiError(404, "NOT_FOUND", "x"));
    const missing = renderWithProviders(
      <ReorderScreen orderId={ORDER} renderProjectAction={action} />,
    );
    expect(await screen.findByText("Không đặt lại được đơn này")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Thử lại" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Chat tư vấn" })).toBeInTheDocument();
    missing.unmount();

    backend(new ApiError(500, "INTERNAL_ERROR", "x"));
    renderWithProviders(<ReorderScreen orderId={ORDER} renderProjectAction={action} />);
    expect(await screen.findByText("Chưa đọc được đơn cũ")).toBeInTheDocument();
    backend();
    await userEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(await screen.findByRole("button", { name: /^Gửi Quán A/ })).toBeInTheDocument();
  });
});

describe("the goods of the old order", () => {
  const project = reorderProjectSchema.parse({
    projectId: "p",
    projectName: "P",
    lines: [line({})],
  });

  it("cannot ask again for a line that names no design, whatever the draft says of it", () => {
    const [cup] = project.lines;
    expect(reorderItems([cup!], undefined)[0]?.blocked).toBeNull();
    expect(reorderItems([{ ...cup!, designId: null }], undefined)[0]?.blocked).toBe(
      "Không đặt lại được",
    );
  });

  it("finds a line on the order by its design before its SKU: one SKU may carry two designs", () => {
    const of = (designName: string, designSnapshotId: string) => ({
      ...order.lines[0],
      designName,
      designSnapshotId,
      previewUrl: `/${designSnapshotId}.webp`,
    });
    const lines = [of("Mùa hè", "s-1"), of("Mùa đông", "s-2")] as unknown as Order["lines"];
    const [winter] = reorderItems(
      [{ ...project.lines[0]!, designName: "Mùa đông", designSnapshotId: "s-2" }],
      { lines },
    );
    expect(winter).toMatchObject({ name: "Mùa đông", src: "/s-2.webp" });
  });
});

describe("reorder draft rules", () => {
  it("sends only requestable lines with a design, at most 20", () => {
    const project = reorderProjectSchema.parse({
      projectId: "p",
      projectName: "P",
      lines: [
        ...Array.from({ length: 22 }, (_, i) => line({ designId: `d-${i}` })),
        line({ designId: null }),
      ],
    });
    expect(requestableLines(project)).toHaveLength(20);
    expect(blockedReasonText("PRODUCT_NOT_AVAILABLE")).toBe("Sản phẩm đã ngừng bán");
    expect(blockedReasonText("SOMETHING_NEW")).toBe("Không đặt lại được");
  });
});
