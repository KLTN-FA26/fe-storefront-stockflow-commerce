"use client";

import { Check } from "lucide-react";

import { cn } from "@/lib/cn";

import type { Announcement, SetState } from "./submit-set-state";

// The steps of a set submission and its screen-reader milestones, shown in the studio's
// "Gửi duyệt" dialog (`SubmitSetDialogRun`).

const STEPS = ["Kiểm tra", "Xác nhận", "Dựng và tải lên", "Mở lượt duyệt"] as const;

/** The four steps of a set submission (spec §8) down the side panel: done ticked, the current one marked. */
export function SetSteps({ step }: { step: SetState["step"] }) {
  return (
    <ol aria-label="Các bước gửi duyệt" className="flex flex-col">
      {STEPS.map((label, i) => {
        const at = i + 1;
        const state = at < step ? "done" : at === step ? "current" : "todo";
        const last = at === STEPS.length;
        return (
          <li
            key={label}
            aria-current={state === "current" ? "step" : undefined}
            className="relative flex items-start gap-3 pb-4 last:pb-0"
          >
            {last ? null : (
              <span
                aria-hidden
                className={cn(
                  "absolute top-7 bottom-1 left-3 w-px",
                  state === "done" ? "bg-positive" : "bg-border-default",
                )}
              />
            )}
            <span
              aria-hidden
              className={cn(
                "relative flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-medium tabular-nums",
                state === "done" && "bg-positive text-ink-inverse border-transparent",
                state === "current" && "border-accent text-accent bg-bg-surface border-2",
                state === "todo" && "border-border-default text-ink-tertiary bg-bg-surface",
              )}
            >
              {state === "done" ? <Check className="size-3.5" strokeWidth={3} /> : at}
            </span>
            <span
              className={cn(
                "pt-0.5 text-sm",
                state === "todo" ? "text-ink-tertiary" : "text-ink-primary",
                state === "current" && "font-semibold",
              )}
            >
              {label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * The run's milestones for a screen reader (WCAG 4.1.3), as the studio's announcer: polite, each
 * a new node so the same words said twice are read twice.
 */
export function SetAnnouncer({ announcement }: { announcement: Announcement | null }) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      aria-label="Tiến độ gửi duyệt"
      className="sr-only"
    >
      {announcement ? <span key={announcement.id}>{announcement.text}</span> : null}
    </div>
  );
}
