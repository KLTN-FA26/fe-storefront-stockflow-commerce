import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { renderWithProviders, signIn, signOut } from "@/test/render";

import { createProject } from "../api";
import { DesignNowButton } from "../components/choose-project-dialog";
import { designBackend } from "./design-backend";

const env = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: env.push }),
  usePathname: () => "/catalog",
}));

const WAIT = { timeout: 4000 };

beforeEach(async () => {
  env.push.mockReset();
  signIn();
  await designBackend();
});
afterEach(() => {
  vi.restoreAllMocks();
  signOut();
});

const open = async () => {
  renderWithProviders(<DesignNowButton variantSlug="ly-12oz">Thiết kế ngay</DesignNowButton>);
  await userEvent.click(screen.getByRole("button", { name: "Thiết kế ngay" }));
  return screen.findByRole("dialog", { name: "Thiết kế trong dự án nào?" });
};

describe("DesignNowButton — a design starts in a project (docs 12 BR-23)", () => {
  it("asks for the project with a tick, then opens the launcher for the variant in the one ticked", async () => {
    const project = await createProject({ name: "Bộ ly quán Hoa" });
    await open();
    const start = screen.getByRole("button", { name: "Bắt đầu thiết kế" });
    expect(start).toBeDisabled();
    await userEvent.click(
      await screen.findByRole("checkbox", { name: "Chọn dự án Bộ ly quán Hoa" }, WAIT),
    );
    expect(screen.getByRole("checkbox", { name: "Chọn dự án Bộ ly quán Hoa" })).toBeChecked();
    await userEvent.click(start);
    expect(env.push).toHaveBeenCalledWith(`/design/new?variant=ly-12oz&project=${project.id}`);
  });

  it("creates a project named in the dialog and starts the design in it", async () => {
    await open();
    await userEvent.click(await screen.findByRole("checkbox", { name: "Tạo dự án mới" }, WAIT));
    await userEvent.type(screen.getByLabelText("Tên dự án mới"), "Bộ mới");
    await userEvent.click(screen.getByRole("button", { name: "Bắt đầu thiết kế" }));
    await waitFor(
      () =>
        expect(env.push).toHaveBeenCalledWith(
          expect.stringMatching(/^\/design\/new\?variant=ly-12oz&project=.+/),
        ),
      WAIT,
    );
  });

  it("does not create a project without a name", async () => {
    await open();
    await userEvent.click(await screen.findByRole("checkbox", { name: "Tạo dự án mới" }, WAIT));
    await userEvent.click(screen.getByRole("button", { name: "Bắt đầu thiết kế" }));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(env.push).not.toHaveBeenCalled();
  });
});
