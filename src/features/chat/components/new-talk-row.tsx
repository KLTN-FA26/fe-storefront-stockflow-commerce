import { Plus } from "lucide-react";
import Link from "next/link";

import { STORE_ROUTES } from "@/constants";

import { cn } from "@/lib/cn";

import { rowShape, rowTint } from "./talk-row";

/** The first row of the list: a talk still to be begun. */
export function NewTalkRow({ current }: { current: boolean }) {
  return (
    <Link
      href={STORE_ROUTES.chat.new}
      aria-current={current ? "page" : undefined}
      className={cn(rowShape, rowTint(current))}
    >
      <span className="border-border-strong flex size-14 shrink-0 items-center justify-center rounded-[var(--r-sm)] border">
        <Plus aria-hidden="true" className="size-6" />
      </span>
      <span className="text-support font-semibold">Cuộc trò chuyện mới</span>
    </Link>
  );
}
