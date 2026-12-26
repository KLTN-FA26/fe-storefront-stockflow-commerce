import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { renderWithProviders } from "@/test/render";

import { DESIGN_NEEDS_COMPUTER } from "../components/new-design-action";
import { ProjectCover } from "../components/project-cover";
import { project } from "./project-fixtures";

// The cover of a project is for the project itself: its name, one more design, its two parts. It names no state and no
// step: several products stand at different places, and each tells its own (owner, 27/12/2026).

const allowed = { allowed: true };
const shut = { allowed: false };
const MORE = "Thao tác khác với dự án";

function show(over: Partial<Parameters<typeof ProjectCover>[0]> = {}) {
  const onCreate = vi.fn();
  const onMoveIn = vi.fn();
  renderWithProviders(
    <ProjectCover
      project={project()}
      bare={false}
      createGate={allowed}
      moveGate={allowed}
      closeGate={allowed}
      onCreate={onCreate}
      onMoveIn={onMoveIn}
      tabs={null}
      {...over}
    />,
  );
  return { onCreate, onMoveIn };
}

describe("the cover of a project", () => {
  it("offers one more design beside the name, and no step of the whole project", async () => {
    const { onCreate } = show();
    expect(screen.getByRole("heading", { level: 1, name: "Bộ ly quán Hoa" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Thêm bản thiết kế" }));
    expect(onCreate).toHaveBeenCalledOnce();
    expect(screen.queryByRole("list")).toBeNull();
    expect(screen.queryByText(/báo giá/i)).toBeNull();
  });

  it("starts an empty project with its first product", async () => {
    const { onCreate } = show({ bare: true });
    expect(screen.getByRole("heading", { name: "Chưa có bản thiết kế" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Chọn sản phẩm để bắt đầu" }));
    expect(onCreate).toHaveBeenCalledOnce();
    expect(screen.queryByRole("button", { name: "Thêm bản thiết kế" })).toBeNull();
  });

  it("says why a design cannot be made here (a phone, a full project), without a locked button", () => {
    show({ createGate: { allowed: false, reason: DESIGN_NEEDS_COMPUTER } });
    expect(
      screen.getByText("Thiết kế chỉ làm được trên máy tính (cửa sổ từ 1024 px)."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Thêm bản thiết kế" })).toBeNull();
  });

  it("keeps what is done now and then behind the dots, each only where it may be done", async () => {
    const { onMoveIn } = show({ closeGate: shut });
    await userEvent.click(screen.getByRole("button", { name: MORE }));
    expect(screen.queryByRole("menuitem", { name: "Đóng dự án" })).toBeNull();
    await userEvent.click(await screen.findByRole("menuitem", { name: "Chuyển bản có sẵn vào" }));
    expect(onMoveIn).toHaveBeenCalledOnce();
  });

  it("closes the project from there, after asking", async () => {
    show();
    await userEvent.click(screen.getByRole("button", { name: MORE }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Đóng dự án" }));
    expect(await screen.findByRole("dialog", { name: "Đóng dự án này?" })).toBeInTheDocument();
  });

  it("says a closed project takes no more, and that its approved designs still can be quoted", () => {
    show({
      project: project({ status: "ARCHIVED", archivedAt: "2026-12-01T08:00:00Z" }),
      createGate: { allowed: false, reason: "Dự án đã đóng" },
      moveGate: shut,
      closeGate: shut,
    });
    expect(screen.getByText("Đã đóng ngày 01/12/2026.")).toBeInTheDocument();
    expect(screen.getByText(/Bản đã duyệt vẫn xin báo giá được\./)).toBeInTheDocument();
    // Said once: not again as the reason nothing can be added.
    expect(screen.queryByText("Dự án đã đóng.")).toBeNull();
    expect(screen.queryByRole("button", { name: MORE })).toBeNull();
    expect(screen.queryByRole("button", { name: "Thêm bản thiết kế" })).toBeNull();
  });
});
