"use client";

import { PRINT_SAMPLE_LABELS as L } from "@/constants/print-samples";
import { isPrintSampleNotFound, roundOf, useMyPrintSampleRound } from "@/lib/print-samples";

import { Alert } from "@/components/shared";
import { Button } from "@/components/ui/button";

import { PrintSampleListSkeleton, PrintSampleLoadError } from "./print-sample-states";
import { SampleRoundDetail } from "./sample-round-detail";

interface SampleRoundScreenProps {
  roundId: string;
  onBack: () => void;
}

/**
 * The round the e-mail, the bell or the chat card links to (`?round=`): read on its own, so it opens whichever page of
 * the list it is on. Another customer's round is a 404 like a missing one (13 BR-13), and says so.
 */
export function SampleRoundScreen({ roundId, onBack }: SampleRoundScreenProps) {
  const query = useMyPrintSampleRound(roundId);
  const round = roundOf(query.data, roundId);

  if (query.isPending) return <PrintSampleListSkeleton />;
  if ((query.error && isPrintSampleNotFound(query.error)) || (query.data && !round)) {
    return (
      <div className="space-y-3">
        <Alert tone="warning">{L.roundNotFound}</Alert>
        <Button type="button" variant="outline" className="min-h-11 px-4" onClick={onBack}>
          {L.backToList}
        </Button>
      </div>
    );
  }
  if (!query.data || !round) {
    return (
      <PrintSampleLoadError
        error={query.error}
        onRetry={() => void query.refetch()}
        retrying={query.isFetching}
      />
    );
  }
  return <SampleRoundDetail sample={query.data} round={round} onBack={onBack} />;
}
