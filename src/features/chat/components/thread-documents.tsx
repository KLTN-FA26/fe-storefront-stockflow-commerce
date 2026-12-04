import Link from "next/link";
import { ChevronRight } from "lucide-react";

import { contextKindLabel } from "../labels";
import { contextHref } from "../selectors";
import type { ChatContext } from "../types";

interface ThreadDocumentsProps {
  /** The contexts the customer is shown (`shownContexts`). */
  contexts: readonly ChatContext[];
  /** Contract id → order id, so a contract chip opens its order's contract section. */
  contractOrders: Readonly<Record<string, string>>;
}

const CHIP =
  "border-border-default bg-bg-surface inline-flex min-h-9 max-w-full items-center gap-1.5 rounded-full border px-3 py-1 text-sm";

/**
 * What the conversation is about, in plain sight under its title: one chip each (kind, then its name or number), a
 * link to its page when the customer has one - a product's back to its storefront page.
 */
export function ThreadDocuments({ contexts, contractOrders }: ThreadDocumentsProps) {
  return (
    <ul aria-label="Nội dung đang trao đổi" className="flex flex-wrap gap-2">
      {contexts.map((context) => {
        const href = contextHref(context, contractOrders[context.refId]);
        const kind = contextKindLabel(context.kind);
        const text = `${kind}${context.label ? ` ${context.label}` : ""}`;
        const body = (
          <>
            <span className="text-ink-tertiary shrink-0">{kind}</span>
            <span className="text-ink-primary min-w-0 truncate font-medium">
              {context.label ?? kind}
            </span>
          </>
        );
        return (
          <li key={context.id} className="max-w-full min-w-0">
            {href ? (
              <Link
                href={href}
                aria-label={text}
                className={`${CHIP} hover:bg-bg-subtle focus-visible:ring-accent focus-visible:ring-2 focus-visible:outline-none`}
              >
                {body}
                <ChevronRight aria-hidden className="text-ink-tertiary size-4 shrink-0" />
              </Link>
            ) : (
              <span aria-label={text} className={CHIP}>
                {body}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
