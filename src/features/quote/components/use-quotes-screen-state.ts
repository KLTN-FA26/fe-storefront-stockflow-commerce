import { parseAsInteger, parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs";
import { useEffect } from "react";

import { QUOTE_STATUS_FILTERS } from "../lifecycle";
import { QUOTE_PAGE_SIZE, useMyQuotes, useQuoteProjects } from "../queries";

import type { QuoteStatusFilter } from "../types";

const urlState = {
  page: parseAsInteger.withDefault(1),
  status: parseAsStringLiteral(QUOTE_STATUS_FILTERS),
  projectId: parseAsString,
};

/** "Báo giá của tôi" (WF-02 D2): the quotes Sale sent, newest first, all or the ones waiting on the customer (`?status=SENT`), as the orders list does (S04-9). */

export function useQuotesScreenState() {
  const [{ page: urlPage, status, projectId }, setUrl] = useQueryStates(urlState, {
    history: "push",
    scroll: true,
  });
  const page = Number.isInteger(urlPage) && urlPage >= 1 ? urlPage : 1;
  const projects = useQuoteProjects();
  const query = useMyQuotes({ page, size: QUOTE_PAGE_SIZE, status, projectId });
  const { data, isPending, isFetching, isPlaceholderData, error, refetch } = query;

  // An out-of-range URL page goes back to a real one (replace, so Back skips the bad URL).
  useEffect(() => {
    if (urlPage !== page) void setUrl({ page }, { history: "replace" });
    else if (data && !isPlaceholderData && page > Math.max(data.totalPages, 1)) {
      void setUrl({ page: Math.max(data.totalPages, 1) }, { history: "replace" });
    }
  }, [urlPage, page, data, isPlaceholderData, setUrl]);

  // Changing the filter starts again at page 1 (state-persistence rules).
  const filter = (value: QuoteStatusFilter | null) => void setUrl({ status: value, page: 1 });

  return {
    page,
    status,
    projectId,
    setUrl,
    projects,
    data,
    isPending,
    isFetching,
    isPlaceholderData,
    error,
    refetch,
    filter,
  };
}
