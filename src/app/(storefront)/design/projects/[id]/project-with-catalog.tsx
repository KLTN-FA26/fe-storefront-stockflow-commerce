"use client";

import { useMemo } from "react";

import { ProjectScreen } from "@/features/product-design/components/project-screen";
import { useProjectQuoteRequests } from "@/features/product-design/quote-request-queries";
import { useMyQuotes, useQuote } from "@/features/quote/queries";
import { quoteStatesOf, shownTotals } from "@/features/quote/selectors";
import {
  QuoteRequestProgress,
  sentQuoteState,
  useQuoteRequestProgress,
} from "@/features/quote-request-progress";
import { useHasPermission } from "@/lib/auth/my-permissions";
import { PERM } from "@/lib/auth/permission-codes";
import { useSignedIn } from "@/lib/auth/use-signed-in";
import { formatDate, formatMoney } from "@/lib/format";

import { useDesignableCatalogue } from "../../designable-products";

import type { ProjectAsk } from "@/features/product-design/components/project-body";
import type { WithQuote } from "@/features/product-design/components/project-cover-standing";

/** The state, the total and the last day of the one quote the cover speaks of; without them where they cannot be read. */
function QuoteTold({
  requestId,
  quoteId,
  draw,
}: Parameters<WithQuote>[0] & { draw: Parameters<WithQuote>[1] }) {
  const allowed = useHasPermission(PERM.quotesRead);
  const progress = useQuoteRequestProgress(requestId, allowed);
  // An empty id asks for nothing.
  const quote = useQuote(allowed ? quoteId : "");
  if (progress.isLoading || quote.isLoading) return draw(undefined);
  const total = quote.data ? shownTotals(quote.data)?.total : null;
  return draw({
    state: progress.data ? sentQuoteState(progress.data) : null,
    total: total == null ? null : formatMoney(total),
    until: quote.data ? formatDate(quote.data.validUntil) : null,
  });
}

/** As many of a project's quotes as are read at once; the ones past them are told without their state. */
const QUOTES_READ = 100;

/** Where the project's quotes stand; asked for only once there are several to tell apart. */
function useQuoteStates(projectId: string) {
  const signedIn = useSignedIn() === true;
  const allowed = useHasPermission(PERM.quotesRead);
  const requests = useProjectQuoteRequests(signedIn ? projectId : null);
  const several = (requests.data ?? []).filter(({ quoteId }) => quoteId).length > 1;
  const { data, isLoading } = useMyQuotes(
    { page: 1, size: QUOTES_READ, projectId },
    allowed && several,
  );
  const states = useMemo(() => data && quoteStatesOf(data.items), [data]);
  return states ?? (isLoading ? "reading" : undefined);
}

/** The catalogue, the progress of a request and its quote are read here: the design feature knows none of them. */
export function ProjectWithCatalog({ projectId, ask }: { projectId: string; ask?: ProjectAsk }) {
  const catalogue = useDesignableCatalogue();
  const quoteStates = useQuoteStates(projectId);
  return (
    <ProjectScreen
      projectId={projectId}
      catalogue={catalogue}
      ask={ask}
      renderProgress={(requestId) => <QuoteRequestProgress requestId={requestId} />}
      withQuote={(asked, draw) => <QuoteTold {...asked} draw={draw} />}
      quoteStates={quoteStates}
    />
  );
}
