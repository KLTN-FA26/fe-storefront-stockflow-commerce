"use client";

import { parseAsInteger, parseAsString, useQueryStates } from "nuqs";

import { PRINT_SAMPLE_LABELS as L } from "@/constants/print-samples";

import { PageHeader } from "@/components/shared";

import { PrintSampleList } from "./print-sample-list";
import { SampleRoundScreen } from "./sample-round-screen";

const urlState = { page: parseAsInteger.withDefault(1), round: parseAsString };

/**
 * "Duyệt mẫu in" (`/my-designs/print-samples`, the BE's permission route): the list of rounds, waiting first, and one
 * round opened by `?round=` — the link of the bell notice, the e-mail and the chat card.
 */
export function PrintSamplesScreen() {
  const [{ page: urlPage, round }, setUrl] = useQueryStates(urlState, {
    history: "push",
    scroll: true,
  });
  const page = Number.isInteger(urlPage) && urlPage >= 1 ? urlPage : 1;
  if (round)
    return <SampleRoundScreen roundId={round} onBack={() => void setUrl({ round: null })} />;
  return (
    <>
      <PageHeader title={L.pageTitle} subtitle={L.pageSubtitle} />
      <PrintSampleList page={page} onPageChange={(next) => void setUrl({ page: next })} />
    </>
  );
}
