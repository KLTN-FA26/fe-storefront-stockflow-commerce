import Link from "next/link";
import { CHAT_WITH_SALES, STORE_ROUTES } from "@/constants";
import { contractWaitingText } from "../contract-signing-rules";
import { Button } from "@/components/ui/button";
import type { Contract } from "../contract-schemas";

export function ContractWaitingNotice({
  contract,
  quoteNumber,
}: {
  contract: Contract;
  quoteNumber?: string | null | undefined;
}) {
  const hint = contractWaitingText(contract, quoteNumber);
  if (!hint) return null;
  return (
    <div role="status" className="space-y-2">
      <p className="text-ink-secondary text-sm">{hint}</p>
      <Button asChild variant="outline" className="min-h-11 w-full">
        <Link href={STORE_ROUTES.chat.about("ORDER", contract.orderId)}>{CHAT_WITH_SALES}</Link>
      </Button>
    </div>
  );
}
