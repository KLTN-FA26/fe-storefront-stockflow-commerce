import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";

import { renderWithProviders } from "@/test/render";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { useDialogFocus } from "../components/use-dialog-focus";

// A dialog opened by state has no `DialogTrigger` for Radix to give the focus back to.

function Page({ waiting = false }: { waiting?: boolean }) {
  const [open, setOpen] = useState(false);
  const focus = useDialogFocus({ waiting });
  return (
    <>
      <Button onClick={() => setOpen(true)}>Tạo dự án</Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button>Thao tác khác</Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem onSelect={() => setOpen(true)}>Đóng dự án</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent aria-describedby={undefined} {...focus}>
          <DialogTitle>Hộp thoại</DialogTitle>
          <Button>Bước đầu</Button>
        </DialogContent>
      </Dialog>
    </>
  );
}

const button = (name: string) => screen.getByRole("button", { name });

describe("useDialogFocus", () => {
  it("starts at the first thing to do and gives the focus back to the button pressed", async () => {
    const user = userEvent.setup();
    renderWithProviders(<Page />);
    await user.click(button("Tạo dự án"));
    await screen.findByRole("dialog");
    expect(button("Bước đầu")).toHaveFocus();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(button("Tạo dự án")).toHaveFocus());
  });

  it("gives it back to the menu's button when a menu item opened it", async () => {
    const user = userEvent.setup();
    renderWithProviders(<Page />);
    await user.click(button("Thao tác khác"));
    await user.click(await screen.findByRole("menuitem", { name: "Đóng dự án" }));
    await screen.findByRole("dialog");
    await user.keyboard("{Escape}");
    await waitFor(() => expect(button("Thao tác khác")).toHaveFocus());
  });

  it("stands on the dialog itself while what it offers is still read", async () => {
    const user = userEvent.setup();
    renderWithProviders(<Page waiting />);
    await user.click(button("Tạo dự án"));
    expect(await screen.findByRole("dialog")).toHaveFocus();
    await user.tab();
    expect(button("Bước đầu")).toHaveFocus();
  });
});
