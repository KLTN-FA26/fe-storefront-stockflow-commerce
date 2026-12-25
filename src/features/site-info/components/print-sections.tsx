import { readPrintFacts } from "../server";
import { PrintComparisonLive, PrintMatrixLive } from "./live";
import { PrintComparisonView } from "./print-comparison-view";
import { PrintMatrixView } from "./print-tables-view";
import { ServerFirst } from "./server-first";

/**
 * The print sections of the public pages, for the server to draw. Every figure comes from the print configuration
 * through the back end (`GET /public/print-facts`), never from this code: staff change methods and minimums on the
 * print-method screen. Without the figures the page still says how each method works, and one line says the figures are
 * missing. A configuration with nothing to list is asked for again by the browser, as after a failed read.
 */

export function PrintComparison() {
  return (
    <ServerFirst
      read={readPrintFacts}
      draw={(facts) => (facts.methods.length > 0 ? <PrintComparisonView facts={facts} /> : null)}
      live={<PrintComparisonLive />}
      loading={<PrintComparisonView isPending />}
    />
  );
}

export function PrintMatrix() {
  return (
    <ServerFirst
      read={readPrintFacts}
      draw={(facts) =>
        facts.productTypes.length > 0 && facts.methods.length > 0 ? (
          <PrintMatrixView facts={facts} />
        ) : null
      }
      live={<PrintMatrixLive />}
      loading={<PrintMatrixView isPending />}
    />
  );
}
