"use client";

import { Check, CloudOff, Loader2, Save, TriangleAlert, type LucideIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { hasErrorCode } from "@/lib/api/describe-error";
import { ApiError } from "@/lib/api/error";
import { cn } from "@/lib/cn";
import { formatTime } from "@/lib/format";

import type { AutosaveState } from "../../autosave";
import { describeDesignError } from "../../errors";

/** The oversize refusal is about the design, not a file: say what the customer can do about it. */
function saveErrorReason(error: unknown) {
  if (hasErrorCode(error, "REQUEST_BODY_TOO_LARGE")) {
    return "Thiết kế quá phức tạp để lưu. Hãy bớt chi tiết rồi thử lại.";
  }
  // FE-02 §A4: the document itself was refused (a colour outside the ink list, an image without its tone or inks, a
  // print method that is gone). The drawing stays on screen; reloading would lose it.
  if (
    error instanceof ApiError &&
    error.code === "VALIDATION_FAILED" &&
    error.fieldErrors?.document
  ) {
    return "Chưa lưu được: màu hoặc ảnh chưa khớp danh sách mực in. Bản vẽ vẫn còn trên màn hình — mở “Mực in” để kiểm tra rồi thử lại.";
  }
  return describeDesignError(error);
}

type Face = { label: string; icon: LucideIcon; tone?: string; spin?: boolean };

const SAVING: Face = { label: "Đang lưu…", icon: Loader2, spin: true };
const SAVED: Face = { label: "Đã lưu", icon: Check };

/** What the button reads in each state: a mark and its own words, never the colour alone. */
const FACES: Record<AutosaveState, Face> = {
  idle: { label: "Lưu", icon: Save },
  pending: SAVING,
  saving: SAVING,
  saved: SAVED,
  error: { label: "Lưu lỗi – Thử lại", icon: TriangleAlert, tone: "text-danger-ink" },
  offline: { label: "Mất kết nối", icon: CloudOff, tone: "text-warning-ink" },
  conflict: { label: "Chưa lưu được", icon: TriangleAlert, tone: "text-danger-ink" },
};

/** The rest of it, in the button's tooltip and description: when it was saved, or why it was not. */
function saveNote(state: AutosaveState, savedAt: string | undefined, error: unknown) {
  if (state === "error") return saveErrorReason(error);
  if (state === "offline") return "Mất kết nối – sẽ lưu khi có mạng";
  if (state === "conflict") return "Thiết kế đã thay đổi ở nơi khác";
  return savedAt ? `Đã lưu lúc ${formatTime(savedAt)} (Ctrl+S)` : "Lưu (Ctrl+S)";
}

/**
 * "Lưu" (Ctrl+S), which also says how the design stands, so the header needs no text beside it: "Đang lưu…" while an
 * edit is on its way, "Đã lưu" once it is stored, "Lưu lỗi – Thử lại" (pressing it tries again), "Mất kết nối".
 * Before the first save of this visit it is a plain "Lưu".
 */
export function SaveButton({
  state,
  savedAt,
  error,
  onSave,
  onRetry,
}: {
  state: AutosaveState;
  savedAt: string | undefined;
  error: unknown;
  onSave: () => void;
  onRetry: () => void;
}) {
  // Reloaded after a conflict it is idle again, and what was saved in this visit still is.
  const { label, icon: Icon, tone, spin } = state === "idle" && savedAt ? SAVED : FACES[state];
  return (
    <Button
      type="button"
      variant="ghost"
      aria-keyshortcuts="Control+S"
      title={saveNote(state, savedAt, error)}
      disabled={state === "conflict"}
      onClick={state === "error" ? onRetry : onSave}
      className={cn("min-h-11 rounded-[var(--r-md)] px-3", tone)}
    >
      <Icon aria-hidden className={cn("size-4", spin && "animate-spin")} />
      {/* A trouble is always in words; the rest is, on a narrow window, the mark and the tooltip. */}
      <span className={cn(tone ? "ml-1.5" : "sr-only xl:not-sr-only xl:ml-1.5")}>{label}</span>
    </Button>
  );
}
