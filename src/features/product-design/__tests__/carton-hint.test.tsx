import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { registerMockRoute } from "@/lib/api/mock-adapter";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { AddToProjectQuoteDialog } from "../components/quote-request-dialog";
import { designBackend } from "./design-backend";
import { ids } from "./fixtures";

// SF-UX-9: the request counts cartons, a buyer thinks in pieces. The dialog says how many pieces a
// carton holds, and what the typed cartons come to, when the design carries its carton spec.

beforeEach(async () => {
  signIn();
  await designBackend();
  // The design's project has asked nothing yet.
  registerMockRoute("GET", "/design-projects/:id/quote-requests", () => ({
    status: 200,
    data: { success: true, data: [] },
    headers: {},
  }));
});
afterEach(() => {
  vi.restoreAllMocks();
  signOut();
});

const renderDialog = (unitsPerCarton?: number) =>
  renderWithProviders(
    <AddToProjectQuoteDialog
      design={{
        id: ids.design,
        name: "Ly giấy logo quán",
        status: "APPROVED",
        project: { id: ids.project, name: "Bộ ly quán", status: "ACTIVE" },
        ...(unitsPerCarton ? { unitsPerCarton } : {}),
      }}
      open
      onOpenChange={() => undefined}
    />,
  );

describe("the quote request's cartons in pieces (SF-UX-9)", () => {
  it("says how many pieces a carton holds and counts the typed cartons in pieces", async () => {
    const user = userEvent.setup();
    renderDialog(1000);
    const cartons = await screen.findByLabelText("Số thùng mong muốn");
    expect(screen.getByText("1 thùng = 1.000 cái")).toBeInTheDocument();
    expect(cartons).toHaveAccessibleDescription(/1 thùng = 1\.000 cái/);

    await user.type(cartons, "50");
    expect(screen.getByText("1 thùng = 1.000 cái · 50 thùng = 50.000 cái")).toBeInTheDocument();
  });

  it("marks the cartons as required with a red asterisk and the date as optional in words (S01-14)", async () => {
    renderDialog(1000);
    const cartons = await screen.findByLabelText("Số thùng mong muốn");
    expect(cartons).toHaveAttribute("aria-required", "true");
    expect(document.querySelector(`label[for="${cartons.id}"]`)).toHaveClass(
      "after:content-['*']",
      "after:text-danger",
    );
    expect(
      screen.getByText("Ngày giao mong muốn chung của dự án (không bắt buộc)"),
    ).toBeInTheDocument();
  });

  it("says nothing of pieces without the carton spec", async () => {
    renderDialog();
    await screen.findByLabelText("Số thùng mong muốn");
    expect(screen.queryByText(/1 thùng =/)).not.toBeInTheDocument();
  });
});

describe("the quote request dialog's close button", () => {
  it("has a Vietnamese accessible name, apart from the footer's buttons", () => {
    renderDialog();
    expect(screen.getByRole("button", { name: "Đóng hộp thoại" })).toBeInTheDocument();
  });
});
