"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo } from "react";

import { STORE_ROUTES } from "@/constants";
import { requestAtAnchor } from "@/constants/quote-request-progress-text";
import { anyQuoted } from "@/features/product-design/components/design-quote";
import { ProjectScreen } from "@/features/product-design/components/project-screen";
import { useProjectQuoteRequests } from "@/features/product-design/quote-request-queries";
import { useMyQuotes } from "@/features/quote/queries";
import { quoteStatesOf } from "@/features/quote/selectors";
import { useAddressAnchor } from "@/hooks/use-address-anchor";
import { useHasPermission } from "@/lib/auth/my-permissions";
import { PERM } from "@/lib/auth/permission-codes";
import { useSignedIn } from "@/lib/auth/use-signed-in";

import { useDesignableCatalogue } from "../../designable-products";

import type { ProjectAsk } from "@/features/product-design/components/project-body";

/** As many of a project's quotes as are read at once; the ones past them are told without their state. */
const QUOTES_READ = 100;

/** Where the project's quotes stand; asked for only once a design of it is on one. */
function useQuoteStates(projectId: string) {
  const signedIn = useSignedIn() === true;
  const allowed = useHasPermission(PERM.quotesRead);
  const requests = useProjectQuoteRequests(signedIn ? projectId : null);
  const quoted = anyQuoted(requests.data ?? []);
  const { data, isLoading } = useMyQuotes(
    { page: 1, size: QUOTES_READ, projectId },
    allowed && quoted,
  );
  const states = useMemo(() => data && quoteStatesOf(data.items), [data]);
  return states ?? (isLoading ? "reading" : undefined);
}

/**
 * The requests stood on this page before they had their own among the quotes: a link to one that is still about, in an
 * open chat or a bookmark, goes on to where it is now.
 */
function useMovedRequest(projectId: string) {
  const router = useRouter();
  const requestId = requestAtAnchor(useAddressAnchor());
  useEffect(() => {
    if (requestId) router.replace(STORE_ROUTES.account.quotes.request(projectId, requestId));
  }, [requestId, projectId, router]);
}

/** The catalogue and the state of its quotes are read here: the design feature knows neither. */
export function ProjectWithCatalog({
  projectId,
  ask,
}: {
  projectId: string;
  ask?: ProjectAsk | undefined;
}) {
  useMovedRequest(projectId);
  const catalogue = useDesignableCatalogue();
  const quoteStates = useQuoteStates(projectId);
  return (
    <ProjectScreen
      projectId={projectId}
      catalogue={catalogue}
      ask={ask}
      quoteStates={quoteStates}
    />
  );
}
