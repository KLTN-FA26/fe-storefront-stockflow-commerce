"use client";

import { parseAsInteger, parseAsString, useQueryStates } from "nuqs";

import { STORE_ROUTES } from "@/constants/routes";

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
    <div data-full="">
      {round ? (
        <SampleRoundScreen roundId={round} backHref={page > 1 ? `${list}?page=${page}` : list} />
      ) : (
        <PrintSampleList page={page} onPageChange={(next) => void setUrl({ page: next })} />
      )}
    </div>
  );
}
