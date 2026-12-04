import { screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MOCK_BLOCKED_SKU, printConfigFor } from "@/lib/api/mock-fixtures/design-print-configs";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { DesignEntry } from "../components/design-entry";
import { designBackend } from "./design-backend";

// "Thiết kế" opens the project dialog, which navigates with the router.
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

beforeEach(async () => {
  signIn();
  await designBackend();
});
afterEach(() => {
  vi.restoreAllMocks();
  signOut();
});

describe("DesignEntry", () => {
  it("offers 'Thiết kế' to the launcher for a variant with a print configuration", async () => {
    renderWithProviders(<DesignEntry variantSlug="cup-paper-12oz-wht" />);

    // A design starts in a project (BR-23): the button asks which before the launcher.
    expect(await screen.findByRole("button", { name: "Thiết kế" })).toBeInTheDocument();
    expect(screen.queryByText("Quy cách này chưa nhận thiết kế")).not.toBeInTheDocument();
  });

  it("says so and offers the Sales chat about the variant for one without (Q14)", async () => {
    renderWithProviders(<DesignEntry variantSlug="bag-kraft-l" />);

    expect(await screen.findByText("Quy cách này chưa nhận thiết kế")).toBeInTheDocument();
    // The variant's id is read by its slug; until then the chat opens without a context.
    await waitFor(() =>
      expect(screen.getByRole("link", { name: "Chat với Sale" })).toHaveAttribute(
        "href",
        expect.stringMatching(/^\/chat\/new\?kind=VARIANT&id=[0-9a-f-]{36}$/),
      ),
    );
    expect(screen.queryByRole("link", { name: "Thiết kế" })).not.toBeInTheDocument();
  });

  it("says only why where the page already offers the Sales chat (L7)", async () => {
    renderWithProviders(<DesignEntry variantSlug="bag-kraft-l" withSalesChat={false} />);

    expect(await screen.findByText("Quy cách này chưa nhận thiết kế")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Chat với Sale" })).not.toBeInTheDocument();
  });

  it("does the same for a variant that is no longer ACTIVE", async () => {
    renderWithProviders(<DesignEntry variantSlug={MOCK_BLOCKED_SKU.toLowerCase()} />);

    expect(await screen.findByText("Quy cách này chưa nhận thiết kế")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Thiết kế" })).not.toBeInTheDocument();
  });

  it("does the same for an ACTIVE variant of a product that is not APPROVED or PUBLISHED", async () => {
    await designBackend({
      printConfigFor: (slug, sku) => {
        const config = printConfigFor(slug, sku);
        return config && { ...config, product: { ...config.product, status: "DRAFT" } };
      },
    });
    renderWithProviders(<DesignEntry variantSlug="cup-paper-12oz-wht" />);

    expect(await screen.findByText("Quy cách này chưa nhận thiết kế")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Thiết kế" })).not.toBeInTheDocument();
  });
});
