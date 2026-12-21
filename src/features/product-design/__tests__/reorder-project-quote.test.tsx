import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { MOCK_DESIGN_IDS } from "@/lib/api/mock-fixtures/design-seed";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { addDesignToProject, createProject } from "../api";
import { ReorderProjectQuote } from "../components/reorder-project-quote";

import { designBackend } from "./design-backend";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
vi.setConfig({ testTimeout: 15000 });
beforeEach(async () => {
  signIn();
  await designBackend();
});
afterEach(() => {
  vi.restoreAllMocks();
  signOut();
});

describe("ReorderProjectQuote (HOP-DONG-API-B §B6)", () => {
  it("opens the project's form with the old order's design and cartons filled in, editable, and sends it", async () => {
    const project = await createProject({ name: "Bộ ly đặt lại" });
    await addDesignToProject(project.id, MOCK_DESIGN_IDS.approved);
    const post = vi.spyOn(api, "post");
    const onSent = vi.fn();
    renderWithProviders(
      <ReorderProjectQuote
        projectId={project.id}
        current
        onSent={onSent}
        prefill={{
          lines: [{ designId: MOCK_DESIGN_IDS.approved, cartons: 14 }],
          desiredBatchCount: 2,
        }}
      />,
    );
    const user = userEvent.setup();
    const trigger = await screen.findByRole("button", { name: "Xem và gửi yêu cầu báo giá" });
    await waitFor(() => expect(trigger).toBeEnabled());
    await user.click(trigger);
    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByRole("checkbox", undefined, { timeout: 3000 })).toBeChecked();
    const cartons = within(dialog).getByLabelText("Số thùng mong muốn");
    expect(cartons).toHaveValue(14);
    await user.clear(cartons);
    await user.type(cartons, "20");
    await user.click(within(dialog).getByRole("button", { name: "Gửi yêu cầu" }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        expect.stringContaining(`/design-projects/${project.id}/quote-request-lines`),
        expect.objectContaining({
          lines: [{ designId: MOCK_DESIGN_IDS.approved, cartons: 20 }],
          desiredBatchCount: 2,
        }),
      ),
    );
    await waitFor(() => expect(onSent).toHaveBeenCalledTimes(1), { timeout: 3000 });
  });
});

describe("ReorderProjectQuote without an approved design", () => {
  it("says why the form cannot open", async () => {
    const project = await createProject({ name: "Bộ ly trống" });
    renderWithProviders(
      <ReorderProjectQuote
        projectId={project.id}
        current
        onSent={vi.fn()}
        prefill={{ lines: [] }}
      />,
    );
    expect(await screen.findByText("Dự án chưa có thiết kế đã duyệt.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Xem và gửi yêu cầu báo giá" })).toBeDisabled();
  });
});
