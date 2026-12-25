import Link from "next/link";

import { afterSalesLinkOf } from "../after-sales-links";
import { contextRowsOf } from "../context-status";
import { outsideDeals } from "../deal-selectors";
import { shownContexts } from "../thread-facts";

import { ProjectPapers } from "./project-papers";

import type { ChatConversation, ChatDeal, ChatMessage } from "../types";

/** A way on from the docket that does not ask for attention. */
export const quietLink =
  "text-note flex min-h-11 items-center underline underline-offset-4 text-left";

/** What else the talk is attached to: help with the order, the documents no deal shows, the whole project's papers. */
export function DocketLinks({
  conversation,
  talkName,
  deals,
  shown,
  timeline,
  contractOrders,
}: {
  conversation: ChatConversation;
  /** What the talk is called at its head, not said again here. */
  talkName: string;
  deals: readonly ChatDeal[];
  /** The deal whose docket is open. */
  shown: ChatDeal | undefined;
  timeline: readonly ChatMessage[];
  /** Contract id → order id, so a contract opens its place in the order. */
  contractOrders: Readonly<Record<string, string>>;
}) {
  const { project, mergedIntoId } = conversation;
  const contexts = shownContexts(conversation.contexts);
  const help = mergedIntoId ? null : afterSalesLinkOf(shown?.order, timeline);
  const others = contextRowsOf(outsideDeals(deals, contexts), contractOrders).flatMap(
    ({ id, kind, name, href }) =>
      href && name !== talkName && name !== kind ? [{ id, kind, name, href }] : [],
  );
  return (
    <>
      {help ? (
        <Link href={help.href} className={quietLink}>
          {help.label}
          {help.number ? <span className="ml-1 tabular-nums">{help.number}</span> : null}
        </Link>
      ) : null}
      {others.map(({ id, kind, name, href }) => (
        <Link key={id} href={href} className={quietLink}>
          {kind}: {name}
        </Link>
      ))}
      {project ? <ProjectPapers projectId={project.id} /> : null}
    </>
  );
}
