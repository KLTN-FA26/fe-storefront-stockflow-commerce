import { QUOTE_SUPPLEMENT_LABELS as S } from "@/constants/quote-supplement";

import type { Contract } from "./contract-schemas";
import type { appliedOrderAmendmentSchema } from "@/lib/domain/order-amendment";
import type { z } from "zod";

type OrderAmendment = z.infer<typeof appliedOrderAmendmentSchema>;

/** Statuses of a contract already signed: past the revision an amendment asked for, nothing to say. */
const SIGNED: ReadonlySet<string> = new Set([
  "CUSTOMER_SIGNED",
  "SIGNED",
  "COMPLETED",
  "LIQUIDATED",
]);

/**
 * What the order page says about the contract after a supplement was applied (flow audit §6.6):
 * Sales redraw it (revision `contractRevision`), then send it again for signing. The customer sees
 * no DRAFT contract (404), so a contract absent or older than that revision is still being redrawn;
 * one sent at that revision waits for the signature; one signed at it needs no word. Nor does one that names the
 * supplement it is redrawn for: the contract's own paper, right above, says so.
 */
export function amendmentContractNotice(
  amendment: OrderAmendment,
  contract: Pick<Contract, "status" | "revision" | "revisingFor"> | null | undefined,
): string | null {
  if (contract?.revisingFor) return null;
  if (amendment.contractRevision == null && !contract) return null;
  const wanted = amendment.contractRevision ?? null;
  const current = contract?.revision ?? null;
  const caughtUp = wanted === null ? Boolean(contract) : current !== null && current >= wanted;
  if (contract && caughtUp && SIGNED.has(contract.status)) return null;
  if (contract && caughtUp && contract.status === "SENT") return S.contractResent(wanted);
  return S.contractRevising(wanted);
}
