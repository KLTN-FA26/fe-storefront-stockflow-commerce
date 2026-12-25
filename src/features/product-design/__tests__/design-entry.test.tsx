import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api/error";
import { MOCK_BLOCKED_SKU, printConfigFor } from "@/lib/api/mock-fixtures/design-print-configs";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { DesignEntry } from "../components/design-entry";
import { designBackend } from "./design-backend";

// "Thiết kế ngay" opens the project dialog, which navigates with the router.
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

// The button loads the project dialog's code once it is on the page. In a test run that takes seconds, in which the
// answers of the tests after it come late: it is here before the first one.
beforeAll(async () => {
  await import("../components/choose-project-dialog");
}, 30_000);

beforeEach(async () => {
  signIn();
  await designBackend();
});
afterEach(() => {
  vi.restoreAllMocks();
  signOut();
});

const VARIANT_ID = "7c1f0a00-0000-4000-8000-000000000a00";
const entry = (slug: string) =>
  renderWithProviders(<DesignEntry variantSlug={slug} variantId={VARIANT_ID} />);
const REFUSED = "Quy cách này chưa nhận thiết kế";
const ask = () => screen.getByRole("link", { name: "Hỏi báo giá" });

describe("DesignEntry", () => {
  it("offers a design, which asks for its project first, for a variant with a print configuration", async () => {
    entry("cup-paper-12oz-wht");
    // A design starts in a project (BR-23): the button asks which before the launcher.
    await userEvent.click(await screen.findByRole("button", { name: "Thiết kế ngay" }));
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    expect(screen.queryByText(REFUSED)).not.toBeInTheDocument();
  });

  it("asks us for a price, about this variant, whether it takes a design or not (L7: once)", async () => {
    const { unmount } = entry("cup-paper-12oz-wht");
    await screen.findByRole("button", { name: "Thiết kế ngay" });
    expect(ask()).toHaveAttribute("href", `/chat/new?kind=VARIANT&id=${VARIANT_ID}`);
    unmount();
    entry("bag-kraft-l");
    await screen.findByText(REFUSED);
    expect(ask()).toHaveAttribute("href", `/chat/new?kind=VARIANT&id=${VARIANT_ID}`);
  });

  it("says that it is still finding out, and offers the chat meanwhile", async () => {
    entry("cup-paper-12oz-wht");
    expect(
      screen.getByRole("status", { name: "Đang kiểm tra quy cách này có nhận thiết kế không" }),
    ).toBeInTheDocument();
    expect(ask()).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: "Thiết kế ngay" })).toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("asks again when it could not find out", async () => {
    const { get } = await designBackend();
    get.mockRejectedValueOnce(new ApiError(400, "BAD_REQUEST", "no"));
    entry("cup-paper-12oz-wht");
    await userEvent.click(await screen.findByRole("button", { name: "Thử lại kiểm tra thiết kế" }));
    expect(await screen.findByRole("button", { name: "Thiết kế ngay" })).toBeInTheDocument();
  });

  it.each([
    ["without a template (Q14)", "bag-kraft-l"],
    ["that is no longer ACTIVE", MOCK_BLOCKED_SKU.toLowerCase()],
  ])("says so for a variant %s", async (_, slug) => {
    entry(slug);
    expect(await screen.findByText(REFUSED)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Thiết kế ngay" })).not.toBeInTheDocument();
  });

  it("does the same for an ACTIVE variant of a product that is not APPROVED or PUBLISHED", async () => {
    await designBackend({
      printConfigFor: (slug, sku) => {
        const config = printConfigFor(slug, sku);
        return config && { ...config, product: { ...config.product, status: "DRAFT" } };
      },
    });
    entry("cup-paper-12oz-wht");
    expect(await screen.findByText(REFUSED)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Thiết kế ngay" })).not.toBeInTheDocument();
  });
});
