"use client";

import { X } from "lucide-react";

import { cn } from "@/lib/cn";

import { talkColumn } from "./talk-column";

/** "Chat tư vấn" went on with a conversation that was open already, instead of beginning another (D2): said once. */
export function ContinuedNotice({ title, onDismiss }: { title: string; onDismiss: () => void }) {
  return (
    <div role="status" className="bg-bg-subtle">
      <div className={cn(talkColumn, "flex items-center gap-2")}>
        <p className="text-note min-w-0 flex-1 py-2.5 text-pretty">
          Quý khách đang nhắn tiếp trong cuộc trò chuyện{" "}
          <span className="font-semibold">{title}</span>.
        </p>
        <button
          type="button"
          aria-label="Đóng thông báo"
          onClick={onDismiss}
          className="text-ink-secondary hover:text-ink-primary -mr-3.5 flex size-11 shrink-0 items-center justify-center"
        >
          <X aria-hidden="true" className="size-4" />
        </button>
      </div>
    </div>
  );
}
