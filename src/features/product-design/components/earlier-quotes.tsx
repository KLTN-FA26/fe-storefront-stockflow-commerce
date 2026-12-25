"use client";

import Link from "next/link";
import { useState } from "react";

import { STORE_ROUTES } from "@/constants";
import { formatDate, formatNumber } from "@/lib/format";

import { answeringQuote } from "./quote-request-status";
import { asked, RequestSheet, sheetLines } from "./request-paper";

import type { ProjectQuoteRequest } from "../types";

/** Where the quotes of a project stand, by their ids; the page reads it (another feature's). */
export type QuoteStates = ReadonlyMap<string, { label: string; waits: boolean }>;

/** So many are told before the rest is asked for. */
const FEW = 4;

/** The quotes a project was given before, newest first: a line for each, which leads to it and all it says. */
export function EarlierQuotes({
  requests,
  states,
}: {
  requests: readonly ProjectQuoteRequest[];
  /** Without them, where they cannot be read, the lines say no state. */
  states: QuoteStates | undefined;
}) {
  const [all, setAll] = useState(false);
  if (requests.length === 0) return null;
  const shown = all ? requests : requests.slice(0, FEW);
  return (
    <RequestSheet id="project-earlier-quotes" title="Báo giá trước đây">
      <ul id="project-earlier-quotes-list" className={sheetLines}>
        {shown.flatMap((request) => {
          const quote = answeringQuote(request);
          if (!quote) return [];
          const state = states?.get(quote.id);
          return (
            <li key={request.id} className="text-note relative py-3">
              <p className="flex flex-wrap items-baseline justify-between gap-x-4">
                <Link
                  href={STORE_ROUTES.account.quotes.detail(quote.id)}
                  className="rounded-[var(--r-sm)] font-semibold tabular-nums underline underline-offset-4 after:absolute after:inset-0"
                >
                  {quote.number || "Xem báo giá"}
                </Link>
                {state ? <span>{state.label}</span> : null}
              </p>
              <p className="text-ink-secondary mt-1 text-pretty break-words">{asked(request)}</p>
              <p className="text-ink-secondary tabular-nums">
                Yêu cầu ngày {formatDate(request.requestedAt)}
              </p>
            </li>
          );
        })}
      </ul>
      {requests.length > FEW ? (
        <button
          type="button"
          aria-expanded={all}
          aria-controls="project-earlier-quotes-list"
          onClick={() => setAll(!all)}
          className="text-note mt-2 -mb-2 min-h-11 cursor-pointer rounded-[var(--r-sm)] font-semibold underline underline-offset-4"
        >
          {all ? "Thu gọn" : `Xem cả ${formatNumber(requests.length)} báo giá`}
        </button>
      ) : null}
    </RequestSheet>
  );
}
