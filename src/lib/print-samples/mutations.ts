import { useMutation, useQueryClient } from "@tanstack/react-query";

import { PRINT_SAMPLE_LABELS as L } from "@/constants/print-samples";
import { toast } from "@/components/shared/Toast";
import type { ApiError } from "@/lib/api/error";
import { ORDERS_QUERY_ROOT } from "@/lib/api/query-keys";

import { answerPrintSampleSkus } from "./api";
import { describePrintSampleError, isStalePrintSampleError } from "./errors";
import { printSampleKeys } from "./queries";
import type { PrintSample, SampleAnswersInput } from "./types";

/** Every print-sample query, and the orders: every SKU of an order approved starts mass printing. */
export function useRefreshPrintSamples() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: printSampleKeys.all }),
      queryClient.invalidateQueries({ queryKey: ORDERS_QUERY_ROOT }),
    ]);
}

interface AnswerVariables {
  roundId: string;
  input: SampleAnswersInput;
}

/**
 * The customer's answers to SKUs of a round (D137), all in one request. Not optimistic: the BE decides whether the
 * round closes. A stale round (answered meanwhile, e.g. on the chat card) is said in a toast and read again.
 */
export function useAnswerPrintSample() {
  const queryClient = useQueryClient();
  const refresh = useRefreshPrintSamples();
  return useMutation<PrintSample, ApiError, AnswerVariables>({
    mutationFn: ({ roundId, input }) => answerPrintSampleSkus(roundId, input),
    onSuccess: (sample, { roundId }) => {
      queryClient.setQueryData(printSampleKeys.round(roundId), sample);
      toast.success(L.sent);
    },
    onError: (error) => {
      if (isStalePrintSampleError(error)) toast.info(describePrintSampleError(error));
    },
    onSettled: refresh,
  });
}
