import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";

import type { Contract } from "../contract-schemas";

function Signature({
  side,
  name,
  children,
}: {
  side: string;
  name: string;
  children: string | null;
}) {
  return (
    <div className="border-ink-primary border-t pt-3">
      <p className="text-note text-ink-secondary">{side}</p>
      <p className="text-sub mt-1 font-semibold break-words">{name}</p>
      {children ? <p className="text-note">{children}</p> : null}
    </div>
  );
}

/** Signed: both signature lines as at the foot of the contract, the customer's filled and ours still to come. */
export function ContractSignedStep({
  contract,
  signer,
  onClose,
}: {
  contract: Contract;
  signer: { name: string; title: string };
  onClose: () => void;
}) {
  return (
    <>
      <p role="status" className="text-pretty">
        Hợp đồng có hiệu lực khi công ty hoàn tất ký.
      </p>
      <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
        <Signature side="Bên mua đã ký" name={signer.name}>
          {signer.title}
        </Signature>
        <Signature side="Bên bán" name="Chờ ký">
          {contract.seller?.name ?? null}
        </Signature>
      </div>
      <DialogFooter>
        <Button type="button" onClick={onClose}>
          Hoàn tất
        </Button>
      </DialogFooter>
    </>
  );
}
