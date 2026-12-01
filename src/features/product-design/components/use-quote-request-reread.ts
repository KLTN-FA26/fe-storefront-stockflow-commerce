"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { fetchProjectQuoteRequests, openQuoteRequest } from "../quote-request-queries";
import type { ProjectQuoteRequest } from "../types";

/**
 * Reading a project's quote request again after a refusal that says it moved on (409 `CONFLICT`,
 * `DESIGN_QUOTE_REQUEST_CLOSED`, `QUOTE_REQUEST_ALREADY_QUOTED`, BE PR #560). `reread(message)`
 * reads the requests now (`fetchProjectQuoteRequests`, into the cache every observer reads), hands
 * the open one to `onFresh` and keeps `message` as the notice. A failed read keeps the caller as it
 * was (its version is stale, so it must not send) and `failed` holds the message owed: another
 * `reread(failed)` tries again.
 */
export function useQuoteRequestReread(
  projectId: string,
  onFresh: (fresh: ProjectQuoteRequest | null) => void = () => undefined,
) {
  const client = useQueryClient();
  const [notice, setNotice] = useState<string | null>(null);
  const [rereading, setRereading] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);

  const reread = async (message: string) => {
    setRereading(true);
    setFailed(null);
    setNotice(null);
    try {
      onFresh(openQuoteRequest(await fetchProjectQuoteRequests(client, projectId)));
      setNotice(message);
    } catch {
      setFailed(message);
    } finally {
      setRereading(false);
    }
  };

  return {
    notice,
    clearNotice: () => setNotice(null),
    rereading,
    failed,
    reread,
    /** Nothing may be sent: a read is under way, or the last one failed. */
    holding: rereading || failed !== null,
  };
}

export type QuoteRequestReread = ReturnType<typeof useQuoteRequestReread>;
