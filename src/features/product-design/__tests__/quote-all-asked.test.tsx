import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";

import { renderWithProviders } from "@/test/render";

import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

import { QuoteAllAsked } from "../components/quote-all-asked";
import { ids } from "./fixtures";

// Asked again for a project whose approved designs are all on a request or a quote: said instead of a form none of
// whose rows can be chosen, with the way to where those are followed.

it("says every approved design was asked for, and leads to the quotes of the project", async () => {
  const onClose = vi.fn();
  renderWithProviders(
    <Dialog open>
      <DialogContent aria-describedby={undefined}>
        <DialogTitle>Yêu cầu báo giá</DialogTitle>
        <QuoteAllAsked projectId={ids.project} onClose={onClose} />
      </DialogContent>
    </Dialog>,
  );
  expect(
    screen.getByText("Các bản đã duyệt của dự án này đều đã được yêu cầu báo giá."),
  ).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Xem báo giá của dự án" })).toHaveAttribute(
    "href",
    `/account/quotes?projectId=${ids.project}`,
  );
  await userEvent.click(screen.getByRole("button", { name: "Đóng" }));
  expect(onClose).toHaveBeenCalledOnce();
});
