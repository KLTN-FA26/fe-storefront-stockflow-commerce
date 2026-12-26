import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { renderWithProviders } from "@/test/render";

import { DesignTile } from "../components/design-tile";
import { design, ids } from "./fixtures";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const show = (over: Record<string, unknown>) =>
  renderWithProviders(
    <DesignTile
      design={design(over)}
      projectId={ids.project}
      open
      quote={undefined}
      states={undefined}
      onAsk={null}
      onDelete={vi.fn()}
    />,
  );

// WF-02 audit item 10: a customer opens a chat about one design (BE C1 with the DESIGN context).
describe("writing to us about one design of a project", () => {
  // Q7, as the BE: a draft is talked over too, whatever its status.
  it.each([
    ["Ly sáng", "APPROVED"],
    ["Ly nháp", "DRAFT"],
  ])("opens the conversation about %s (%s)", async (name, status) => {
    show({ name, status });
    await userEvent.click(screen.getByRole("button", { name: `Thao tác khác với ${name}` }));
    expect(await screen.findByRole("menuitem", { name: `Nhắn về ${name}` })).toHaveAttribute(
      "href",
      `/chat/new?kind=DESIGN&id=${ids.design}`,
    );
  });
});
