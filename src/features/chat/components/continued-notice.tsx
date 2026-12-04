"use client";

import { X } from "lucide-react";

import { CHAT_PROJECT_LABELS as P } from "@/constants/chat-project";

import { Button } from "@/components/ui/button";

export function ContinuedNotice({ title, onDismiss }: { title: string; onDismiss: () => void }) {
  return (
    <div
      role="status"
      className="border-border-default bg-bg-subtle flex items-center justify-between gap-2 border-b px-4 py-2 sm:px-6"
    >
      <p className="text-ink-primary text-sm">{P.continuing(title)}</p>
      <Button
        variant="ghost"
        size="icon"
        className="min-h-11 min-w-11"
        aria-label={P.dismiss}
        onClick={onDismiss}
      >
        <X aria-hidden className="size-4" />
      </Button>
    </div>
  );
}
