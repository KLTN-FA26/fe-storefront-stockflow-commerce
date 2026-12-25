import { screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { designBackend } from "@/features/product-design/__tests__/design-backend";
import { printConfigFor } from "@/lib/api/mock-fixtures/design-print-configs";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { VariantWithDesign } from "../variant-with-design";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

// The mock adapter adds latency per request, and the page reads several (product, stock, print config…).
const WAIT = { timeout: 5000 };

const CUP = "cup-paper-12oz-wht";
const CUP_SKU = "CUP-PAPER-12OZ-WHT";

beforeEach(() => {
  signIn();
});
afterEach(() => {
  vi.restoreAllMocks();
  signOut();
});

/** The variant page as the route composes it: the catalog screen with the design feature's entry. */
describe("the variant page of a customizable product", () => {
  it("offers a design for a variant with a print configuration, beside the chat about it", async () => {
    await designBackend();
    renderWithProviders(<VariantWithDesign slug={CUP} />);

    expect(await screen.findByRole("button", { name: "Thiết kế ngay" }, WAIT)).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Hỏi báo giá" })).toHaveLength(1);
  });

  it("offers the chat once for a variant without one, and says why it takes no design", async () => {
    await designBackend({
      printConfigFor: (slug, sku) => (sku === CUP_SKU ? null : printConfigFor(slug, sku)),
    });
    renderWithProviders(<VariantWithDesign slug={CUP} />);

    expect(
      await screen.findByText("Quy cách này chưa nhận thiết kế", undefined, WAIT),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Hỏi báo giá" })).toHaveLength(1);
    const cover = screen.getByRole("heading", { level: 1 }).closest("header")!;
    expect(within(cover).queryByRole("button", { name: "Thiết kế ngay" })).not.toBeInTheDocument();
  });
});
