import { PageEnding } from "./page-ending";
import { Clauses } from "./terms/clauses";
import { Defaults } from "./terms/defaults";
import { Limits } from "./terms/limits";
import { Parties } from "./terms/parties";

import type { ReactNode } from "react";

/**
 * The terms, in the order a contract has them: what holds unless it says otherwise, whom it binds and how they sign,
 * the times that run, and the clauses that are only read. `seller` is the company's registered name and data.
 */
export function TermsPage({ seller }: { seller: ReactNode }) {
  return (
    <div data-ground="coffee" className="bg-bg-surface text-ink-primary">
      <Defaults />
      <Parties registered={seller} />
      <Limits />
      <Clauses />
      <PageEnding from="terms" />
    </div>
  );
}
