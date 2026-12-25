import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { renderWithProviders } from "@/test/render";

import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

import { QuoteAllAsked } from "../components/quote-all-asked";
import { ids } from "./fixtures";

// Asked again for a project whose approved designs are all on a request or a quote: said instead of a form none of
// whose rows can be chosen, with the way on.

const HERE = `/design/projects/${ids.project}`;

function show(onClose = vi.fn()) {
  renderWithProviders(
    <Dialog open>
      <DialogContent aria-describedby={undefined}>
        <DialogTitle>Yêu cầu báo giá</DialogTitle>
        <QuoteAllAsked projectId={ids.project} onClose={onClose} />
      </DialogContent>
    </Dialog>,
  );
  return onClose;
}

afterEach(() => window.history.replaceState(null, "", "/"));

describe("QuoteAllAsked", () => {
  it("leads to the project from anywhere else", () => {
    window.history.replaceState(null, "", "/chat/1");
    show();
    expect(
      screen.getByText(/^Các bản đã duyệt của dự án này đều đã được yêu cầu báo giá\. Trang dự án/),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Mở dự án" })).toHaveAttribute("href", HERE);
  });

  it("on the project's own page only closes", async () => {
    window.history.replaceState(null, "", HERE);
    const onClose = show();
    expect(
      screen.getByText("Các bản đã duyệt của dự án này đều đã được yêu cầu báo giá."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("link")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Đóng" }));
    expect(onClose).toHaveBeenCalledOnce();
  });
});
