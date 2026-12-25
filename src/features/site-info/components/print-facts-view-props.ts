import type { PrintFacts } from "../types";

/**
 * What the print blocks draw from, whoever read it: the server (`print-sections.tsx`) or, where it could not, the
 * browser (`print-live.tsx`). The views are not client code: on the server's way none of them is sent to the browser.
 */
export interface PrintFactsViewProps {
  /** Missing until they are read, or when they could not be. */
  facts?: PrintFacts | undefined;
  /** The first read has not answered yet. */
  isPending?: boolean;
  /** Reads them again: only a browser can. */
  onRetry?: (() => void) | undefined;
}
