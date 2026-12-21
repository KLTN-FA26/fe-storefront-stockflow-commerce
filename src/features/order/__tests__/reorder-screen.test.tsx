import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { ReorderScreen, type ReorderProjectAction } from "../components/reorder-screen";
import { blockedReasonText, requestableLines, reorderProjectSchema } from "../reorder-draft";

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
    const get = vi.spyOn(api, "get").mockResolvedValue({ data: draft });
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
    expect(screen.getByRole("link", { name: "Chat với Sale" })).toHaveAttribute(
      "href",
      `/chat/new?kind=ORDER&id=${ORDER}`,
    );

    await userEvent.click(first);
    expect(
      within(screen.getByRole("region", { name: "Quán A" })).getByText("Đã gửi"),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Gửi Quán B/ })).toHaveAttribute(
      "data-current",
      "true",
    );
    await userEvent.click(screen.getByRole("button", { name: /Gửi Quán B/ }));
    expect(await screen.findByText("Đã gửi hết yêu cầu báo giá.")).toBeInTheDocument();
  });

  it("says when nothing can be ordered again, and when the order cannot be read", async () => {
    vi.spyOn(api, "get").mockResolvedValueOnce({
      data: {
        ...draft,
        projects: [
          {
            ...draft.projects[0],
            lines: [line({ requestable: false, blockedReason: "SKU_NOT_ACTIVE" })],
          },
        ],
      },
    });
    const { unmount } = renderWithProviders(
      <ReorderScreen orderId={ORDER} renderProjectAction={action} />,
    );
    expect(await screen.findByText("Không có mặt hàng nào đặt lại được.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Gửi/ })).not.toBeInTheDocument();
    unmount();

    vi.spyOn(api, "get").mockRejectedValue(new ApiError(404, "NOT_FOUND", "x"));
    renderWithProviders(<ReorderScreen orderId={ORDER} renderProjectAction={action} />);
    expect(await screen.findByText("Không đặt lại được đơn này.")).toBeInTheDocument();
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
