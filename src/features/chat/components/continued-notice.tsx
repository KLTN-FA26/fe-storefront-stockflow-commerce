"use client";

import Link from "next/link";
import { X } from "lucide-react";

import { STORE_ROUTES } from "@/constants";

import { CARD_LINK } from "./cards/card-frame";

/**
 * CHAT-HOP-DONG D2: "Chat với Sale" continued the customer's open general conversation instead of opening one. Said
 * once, with the way to a new conversation for a different matter; dismissing it clears `?continued=1`.
 */
export function ContinuedNotice({ title, onDismiss }: { title: string; onDismiss: () => void }) {
  return (
    <div
      role="status"
      className="border-border-default bg-bg-subtle flex items-start gap-2 border-b px-4 py-2 sm:px-6"
    >
      <div className="min-w-0 flex-1 text-sm">
        <p className="text-ink-primary">
          Đang tiếp tục cuộc trò chuyện «<span className="font-medium">{title}</span>».
        </p>
        <Link href={STORE_ROUTES.chat.newTopic} className={`${CARD_LINK} -ml-2`}>
          Bắt đầu cuộc trò chuyện mới
        </Link>
      </div>
      <button
        type="button"
        aria-label="Đóng thông báo"
        onClick={onDismiss}
        className="text-ink-secondary hover:text-ink-primary focus-visible:ring-accent inline-flex size-11 shrink-0 items-center justify-center rounded-full focus-visible:ring-2 focus-visible:outline-none"
      >
        <X aria-hidden className="size-4" />
      </button>
    </div>
  );
}
