"use client";

import { parseAsInteger, parseAsString, useQueryStates } from "nuqs";

import { STORE_ROUTES } from "@/constants/routes";
import { cn } from "@/lib/cn";

import { PrintSampleList } from "./print-sample-list";
import { SampleRoundScreen } from "./sample-round-screen";

const urlState = { page: parseAsInteger.withDefault(1), round: parseAsString };

/**
 * "Duyệt mẫu in" (`/my-designs/print-samples`, the BE's permission route): the samples, waiting first, and one round
 * opened by `?round=`, the link of the bell notice, the e-mail and the chat card.
 */
export function PrintSamplesScreen() {
  const [{ page: urlPage, round }, setUrl] = useQueryStates(urlState, {
    history: "push",
    scroll: true,
  });
  const page = Number.isInteger(urlPage) && urlPage >= 1 ? urlPage : 1;
  const { list } = STORE_ROUTES.printSamples;
  return (
    <div data-full="" className="relative">
      {/* The header looks once, as the page opens, for what it takes its colour from. The list and a round are one
          address to it, so what it found has to stay when the one makes room for the other. */}
      <span
        aria-hidden="true"
        data-head="moss"
        className={cn("pointer-events-none absolute inset-x-0 top-0", round ? "h-full" : "h-px")}
      />
      {round ? (
        <SampleRoundScreen roundId={round} backHref={page > 1 ? `${list}?page=${page}` : list} />
      ) : (
        <PrintSampleList page={page} onPageChange={(next) => void setUrl({ page: next })} />
      )}
    </div>
  );
}
