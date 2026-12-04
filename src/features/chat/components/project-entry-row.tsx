"use client";

import { FolderOpen } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQueryState } from "nuqs";

import { STORE_ROUTES } from "@/constants";
import { CHAT_PROJECT_ENTRY_TEXT as T } from "@/constants/chat-thread-panel-text";

import { cn } from "@/lib/cn";

/** A design project of the customer's, as the inbox lists it before it has a conversation of its own. */
export interface ChatProjectEntry {
  id: string;
  name: string;
}

/**
 * One project without a conversation yet: it opens the new-chat screen about the project (BE C1 with a
 * DESIGN_PROJECT context resolves the project's own conversation, `openOfProject`), where the first message opens it.
 */
export function ProjectEntryRow({ project }: { project: ChatProjectEntry }) {
  const href = STORE_ROUTES.chat.about("DESIGN_PROJECT", project.id);
  const [kind] = useQueryState("kind");
  const [id] = useQueryState("id");
  const active =
    usePathname() === STORE_ROUTES.chat.new && kind === "DESIGN_PROJECT" && id === project.id;
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "focus-visible:ring-accent flex min-h-16 items-center gap-3 rounded-[var(--r-md)] px-3 py-2.5 transition-colors focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset",
        active ? "bg-accent/10" : "hover:bg-bg-subtle",
      )}
    >
      <span
        aria-hidden
        className="bg-bg-muted text-ink-secondary flex size-11 shrink-0 items-center justify-center rounded-full"
      >
        <FolderOpen className="size-5" />
      </span>
      <span className="min-w-0 flex-1 space-y-0.5">
        <span className="text-ink-primary line-clamp-2 block text-sm font-semibold break-words">
          {T.title(project.name)}
        </span>
        <span className="text-accent block text-xs font-medium">{T.start}</span>
      </span>
    </Link>
  );
}
