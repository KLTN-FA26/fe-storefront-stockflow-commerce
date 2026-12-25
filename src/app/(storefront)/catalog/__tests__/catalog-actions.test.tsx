import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";

import { ProductCard } from "@/components/storefront/product-card";

import { CatalogActions } from "../catalog-actions";

/** The dialog's code, which arrives when the test lets it. */
const dialog = vi.hoisted(() => {
  let letIn = () => {};
  const arrived = new Promise<void>((resolve) => {
    letIn = resolve;
  });
  return { timesAsked: 0, arrived, arrive: () => letIn() };
});
vi.mock("@/features/product-design/components/choose-project-dialog", async () => {
  dialog.timesAsked += 1;
  await dialog.arrived;
  return {
    ChooseProjectDialog: ({ open, variantSlug }: { open: boolean; variantSlug: string }) =>
      open ? <div role="dialog" aria-label={`Chọn dự án cho ${variantSlug}`} /> : null,
  };
});

it("a page with no card loads no design code; a card's button never waits for its dialog", async () => {
  const user = userEvent.setup();
  const view = render(
    <CatalogActions>
      <p>Danh mục đang tải</p>
    </CatalogActions>,
  );
  await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
  expect(dialog.timesAsked).toBe(0);

  view.rerender(
    <CatalogActions>
      {["ly-12oz", "ly-16oz"].map((slug) => (
        <ProductCard
          key={slug}
          href={`/catalog/variants/${slug}`}
          name={slug}
          said={["Ly giấy"]}
          actionKey={slug}
          askHref="/chat/new"
        />
      ))}
    </CatalogActions>,
  );
  const [button] = screen.getAllByRole("button", { name: "Thiết kế ngay" });
  expect(button).toBeEnabled();
  await waitFor(() => expect(dialog.timesAsked).toBe(1)); // once, however many cards

  // From the keyboard, while the dialog's code is still on its way: nothing is lost.
  await user.tab();
  await user.tab();
  expect(button).toHaveFocus();
  await user.keyboard("{Enter}");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

  await act(async () => dialog.arrive());
  expect(await screen.findByRole("dialog", { name: "Chọn dự án cho ly-12oz" })).toBeVisible();
  expect(screen.getAllByRole("button", { name: "Thiết kế ngay" })[0]).toBe(button);
  expect(button).toHaveFocus();
});
