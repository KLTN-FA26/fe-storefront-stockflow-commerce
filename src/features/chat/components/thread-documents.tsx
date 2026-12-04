import Link from "next/link";
import { ChevronRight } from "lucide-react";

import { CHAT_THREAD_PANEL_TEXT as T } from "@/constants/chat-thread-panel-text";

import { ToneBadge } from "@/components/storefront/tone-badge";

import type { ContextRow } from "../context-status";

const ROW = "flex min-h-11 items-center gap-2 rounded-[var(--r-md)] px-2 py-1.5 text-sm";

/**
 * What the conversation is about, one row each: kind, number or name, its current status when known; a link to its
 * page when the customer has one.
 */
export function ThreadDocuments({ rows }: { rows: readonly ContextRow[] }) {
  if (rows.length === 0) return <p className="text-ink-tertiary px-2 text-sm">{T.empty}</p>;
  return (
    <ul aria-label={T.title} className="space-y-0.5">
      {rows.map((row) => {
        const text = `${row.kind}${row.name !== row.kind ? ` ${row.name}` : ""}`;
        const body = (
          <>
            <span className="min-w-0 flex-1">
              <span className="text-ink-tertiary block text-xs">{row.kind}</span>
              <span className="text-ink-primary block truncate font-medium">{row.name}</span>
            </span>
            {row.status ? (
              <ToneBadge label={row.status.label} tone={row.status.tone} size="sm" />
            ) : null}
          </>
        );
        return (
          <li key={row.id}>
            {row.href ? (
              <Link
                href={row.href}
                aria-label={text}
                className={`${ROW} hover:bg-bg-subtle focus-visible:ring-accent focus-visible:ring-2 focus-visible:outline-none`}
              >
                {body}
                <ChevronRight aria-hidden className="text-ink-tertiary size-4 shrink-0" />
              </Link>
            ) : (
              <div aria-label={text} className={ROW}>
                {body}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
