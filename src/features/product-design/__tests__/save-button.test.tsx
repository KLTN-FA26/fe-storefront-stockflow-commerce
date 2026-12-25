import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api/error";

import type { AutosaveState } from "../autosave";
import { SaveButton } from "../components/studio/save-button";

const SAVED_AT = "2026-12-24T03:05:00Z"; // 10:05 in Việt Nam

function setup(state: AutosaveState, savedAt?: string, error?: unknown) {
  const onSave = vi.fn();
  const onRetry = vi.fn();
  render(
    <SaveButton state={state} savedAt={savedAt} error={error} onSave={onSave} onRetry={onRetry} />,
  );
  return { button: screen.getByRole("button"), onSave, onRetry };
}

describe("SaveButton", () => {
  it.each<[AutosaveState, string | undefined, string, string]>([
    ["idle", undefined, "Lưu", "Lưu (Ctrl+S)"],
    ["pending", undefined, "Đang lưu…", "Lưu (Ctrl+S)"],
    ["saving", SAVED_AT, "Đang lưu…", "Đã lưu lúc 10:05 (Ctrl+S)"],
    ["saved", SAVED_AT, "Đã lưu", "Đã lưu lúc 10:05 (Ctrl+S)"],
    // Read again after a conflict: idle, and still saved in this visit.
    ["idle", SAVED_AT, "Đã lưu", "Đã lưu lúc 10:05 (Ctrl+S)"],
    ["offline", SAVED_AT, "Mất kết nối", "Mất kết nối – sẽ lưu khi có mạng"],
  ])("%s (saved at %s) reads %s, and a press saves", async (state, savedAt, label, note) => {
    const { button, onSave, onRetry } = setup(state, savedAt);

    expect(button).toHaveTextContent(label);
    expect(button).toHaveAccessibleName(label);
    expect(button).toHaveAccessibleDescription(note);
    expect(button).toHaveAttribute("aria-keyshortcuts", "Control+S");
    await userEvent.click(button);
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onRetry).not.toHaveBeenCalled();
  });

  it("a failed save says so in words, says why, and a press tries again", async () => {
    const error = new ApiError(413, "REQUEST_BODY_TOO_LARGE", "Too large");
    const { button, onSave, onRetry } = setup("error", SAVED_AT, error);

    expect(button).toHaveTextContent("Lưu lỗi – Thử lại");
    expect(button).toHaveAccessibleDescription(/^Thiết kế quá phức tạp để lưu/);
    await userEvent.click(button);
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(onSave).not.toHaveBeenCalled();
  });

  it("a design changed elsewhere cannot be saved until that is settled", () => {
    const { button } = setup("conflict", SAVED_AT);

    expect(button).toBeDisabled();
    expect(button).toHaveTextContent("Chưa lưu được");
    expect(button).toHaveAccessibleDescription("Thiết kế đã thay đổi ở nơi khác");
  });
});
