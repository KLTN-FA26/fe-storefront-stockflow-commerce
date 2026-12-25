"use client";

import { ProjectScreen } from "@/features/product-design/components/project-screen";
import { useQuote } from "@/features/quote/queries";
import { shownTotals } from "@/features/quote/selectors";
import {
  QuoteRequestProgress,
  sentQuoteState,
  useQuoteRequestProgress,
} from "@/features/quote-request-progress";
import { useHasPermission } from "@/lib/auth/my-permissions";
import { PERM } from "@/lib/auth/permission-codes";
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

/** The catalogue, the progress of a request and its quote are read here: the design feature knows none of them. */
export function ProjectWithCatalog({ projectId, ask }: { projectId: string; ask?: ProjectAsk }) {
  const catalogue = useDesignableCatalogue();
  return (
    <ProjectScreen
      projectId={projectId}
      catalogue={catalogue}
      ask={ask}
      renderProgress={(requestId) => <QuoteRequestProgress requestId={requestId} />}
      withQuote={(asked, draw) => <QuoteTold {...asked} draw={draw} />}
    />
  );
}
