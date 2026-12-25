import { readPrintFacts } from "../server";
import { ProductTypeFactsLive } from "./live";
import { ProductTypeFactsView } from "./product-facts-view";
import { ServerFirst } from "./server-first";

/** What products of one kind are printed by, for the server to draw (`product-facts-view.tsx`). */
export function ProductTypeFacts({ codes }: { codes: readonly string[] }) {
  const code = codes.join(" ");
  return (
    <ServerFirst
      read={readPrintFacts}
      // Read, but without these products: the block says so itself, the browser would read the same.
      draw={(facts) => <ProductTypeFactsView facts={facts} code={code} />}
      live={<ProductTypeFactsLive code={code} />}
      loading={<ProductTypeFactsView isPending code={code} />}
    />
  );
}
