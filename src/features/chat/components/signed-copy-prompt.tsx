"use client";

import { X } from "lucide-react";

import { Button } from "@/components/ui/button";

/**
 * What the order page's "Gửi bản đã ký" asks for (`?attach=pdf`): the signed contract. A browser opens a file picker only
 * on a user's click, so the page never opens it by itself: the button is that click. Gone once a file is sent.
 */
export function SignedCopyPrompt({
  onChoose,
  onDismiss,
}: {
  onChoose: () => void;
  onDismiss: () => void;
}) {
  return (
    <section
      aria-labelledby="signed-copy-prompt"
      className="border-border-default flex flex-wrap items-center gap-x-4 gap-y-1 border-b py-2 pl-4"
    >
      <p id="signed-copy-prompt" className="text-note min-w-0 flex-1 font-semibold">
        Gửi hợp đồng đã ký, tệp PDF hoặc ảnh chụp
      </p>
      <Button type="button" variant="outline" onClick={onChoose}>
        Chọn hợp đồng
      </Button>
      <button
        type="button"
        aria-label="Ẩn lời nhắc gửi hợp đồng"
        onClick={onDismiss}
        className="text-ink-secondary hover:text-ink-primary flex size-11 shrink-0 items-center justify-center transition-colors"
      >
        <X aria-hidden="true" className="size-4" />
      </button>
    </section>
  );
}
