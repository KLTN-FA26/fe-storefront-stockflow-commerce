"use client";

import { useMediaQuery } from "@/hooks/use-media-query";

import { ThreadContextActions, ThreadContextDisclosure } from "./thread-context-panel";
import { ThreadHeader } from "./thread-header";

import type { ThreadContextProps } from "./thread-context-panel";

/** Below Tailwind's `lg`, where the thread has no right column (`ThreadSidePanel`). */
const NARROW = "(max-width: 1023px)";

/**
 * The thread's header bar: one compact block (title, status, Sale in charge, response expectation). From `lg` up the
 * documents and actions are the right column's; below it the actions stay in sight here and the documents fold into
 * one row. Mounted only when narrow, so the actions are never in the page twice.
 */
export function ThreadTop(props: ThreadContextProps) {
  const narrow = useMediaQuery(NARROW);
  return (
    <div className="bg-bg-surface border-border-default border-b px-4 py-3 sm:px-6">
      <ThreadHeader conversation={props.conversation} />
      {narrow ? (
        <div className="space-y-1 pt-2 lg:hidden">
          <ThreadContextActions {...props} />
          <ThreadContextDisclosure
            conversation={props.conversation}
            contractOrders={props.contractOrders}
          />
        </div>
      ) : null}
    </div>
  );
}
