import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { renderWithProviders } from "@/test/render";

import { PreviewStrip } from "../components/project-card";

const sent = (n: number) => ({
  previewUrl: `https://example.test/preview-${n}.png`,
  product: { slug: "ly-12oz", title: "Ly giấy 12oz" },
});
const draft = { previewUrl: null, product: { slug: "ly-12oz", title: "Ly giấy 12oz" } };

afterEach(() => vi.restoreAllMocks());

describe("PreviewStrip — a project's designs as tiles", () => {
  it("shows a design never sent for review by its product's image", async () => {
    vi.spyOn(api, "get").mockResolvedValue({
      data: { images: [{ url: "https://example.test/product.png" }] },
    });
    renderWithProviders(<PreviewStrip designs={[sent(1), draft]} count={2} name="Bộ ly" />);
    expect(screen.getByRole("img", { name: "Bản thiết kế 1 của Bộ ly" })).toBeInTheDocument();
    expect(await screen.findByRole("img", { name: "Ảnh sản phẩm Ly giấy 12oz" })).toHaveAttribute(
      "src",
      expect.stringContaining("product.png"),
    );
    expect(api.get).toHaveBeenCalledWith("/catalog/variants/ly-12oz/gallery", expect.anything());
  });

  it("past four, draws three designs and +n for the others", () => {
    const designs = [1, 2, 3, 4, 5, 6, 7].map(sent);
    renderWithProviders(<PreviewStrip designs={designs} count={7} name="Bộ ly" />);
    expect(screen.getAllByRole("img")).toHaveLength(3);
    expect(screen.getByLabelText("Và 4 bản khác")).toHaveTextContent("+4");
  });

  it("shows four designs as four tiles, with no +n", () => {
    const designs = [1, 2, 3, 4].map(sent);
    renderWithProviders(<PreviewStrip designs={designs} count={4} name="Bộ ly" />);
    expect(screen.getAllByRole("img")).toHaveLength(4);
    expect(screen.queryByLabelText(/bản khác/)).not.toBeInTheDocument();
  });

  it("keeps a mark per design while the project is read, and says when it has none", () => {
    const { unmount } = renderWithProviders(
      <PreviewStrip designs={undefined} count={2} name="Bộ ly" />,
    );
    expect(screen.getByText("Bản thiết kế 2 của Bộ ly")).toBeInTheDocument();
    unmount();
    renderWithProviders(<PreviewStrip designs={[]} count={0} name="Bộ ly" />);
    expect(screen.getByText("Chưa có bản thiết kế")).toBeInTheDocument();
  });
});
