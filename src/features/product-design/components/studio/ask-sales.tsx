"use client";

import { SaleHelp, type SaleIssue } from "../sale-help";
import { useStudio } from "./studio-context";

export { needsSale } from "../sale-help";

/** `SaleHelp` about the design open in the studio. */
export function AskSales({ issues }: { issues: readonly SaleIssue[] }) {
  const { design } = useStudio();
  return (
    <div className="px-2">
      <SaleHelp design={design} issues={issues} />
    </div>
  );
}
