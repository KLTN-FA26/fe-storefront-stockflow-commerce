import { contractWaitingText } from "../contract-signing-rules";
import type { Contract } from "../contract-schemas";

/** What the contract itself waits for, when that is not the customer (BE audit 2026-12-04). */
export function ContractWaitingNotice({
  contract,
  quoteNumber,
}: {
  contract: Contract;
  quoteNumber?: string | null | undefined;
}) {
  const hint = contractWaitingText(contract, quoteNumber);
  return hint ? (
    <p role="status" className="text-support max-w-[44em] text-pretty">
      {hint}
    </p>
  ) : null;
}
