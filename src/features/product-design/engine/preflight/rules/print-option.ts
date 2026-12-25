import type { ColourRules } from "../../document/inks";
import type { PrintBlock } from "../../document/schema";
import type { FrameRules } from "../../surfaces/print-frames";

/** One print option as the checks need it. */
export type PreflightPrintOption = ColourRules &
  FrameRules & {
    methodCode: string;
    printLayout: string;
    overLimitPolicy: string;
    /** `PHOTO` prints a photo; `SOLID` and `TINT` only solid inks. */
    toneMode: string;
  };

/** The option of the document's print choice, while the template still offers it. */
export const optionOf = (options: readonly PreflightPrintOption[] | undefined, print: PrintBlock) =>
  options?.find(
    (candidate) =>
      candidate.methodCode === print.methodCode && candidate.printLayout === print.layout,
  );
