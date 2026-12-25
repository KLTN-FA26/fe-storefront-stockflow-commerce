"use client";

import { FileDown } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { useSeen } from "@/hooks/use-seen";
import {
  describeEInvoiceError,
  getMyEInvoiceFile,
  invoiceNumberText,
  invoiceTypeLabel,
  useMyEInvoiceErrorNotices,
  type CustomerEInvoice,
  type EInvoiceFileKind,
} from "@/lib/einvoices";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";

import { quietLink } from "../shared/links";

const KINDS = ["PDF", "XML"] as const satisfies readonly EInvoiceFileKind[];

/** What kind of invoice it is and which one it stands for, in words; null for an ordinary one that still holds. */
function standing(invoice: CustomerEInvoice, numberOf: (id: string) => string | undefined) {
  const named = (reference: CustomerEInvoice["replaces"]) =>
    reference ? (numberOf(reference.id) ?? reference.code) : null;
  if (invoice.status === "REPLACED") {
    const by = named(invoice.replacedBy);
    return by ? `Đã được thay bằng hóa đơn ${by}` : "Đã được thay bằng hóa đơn khác";
  }
  const kind = invoiceTypeLabel(invoice);
  if (invoice.type === "REPLACEMENT") {
    const replaced = named(invoice.replaces);
    return replaced ? `${kind} cho ${replaced}` : kind;
  }
  if (invoice.type === "ADJUSTMENT") return kind;
  return invoice.adjusted ? "Có hóa đơn điều chỉnh kèm theo" : null;
}

/** One invoice: its number and day, what kind it is where that matters, its amount, and its two files. */
export function InvoiceRow({
  invoice,
  orderHref,
  numberOf,
}: {
  invoice: CustomerEInvoice;
  /** The invoices of its order. */
  orderHref: string;
  /** The number the customer reads for another invoice of theirs; `code` is the BE's own. */
  numberOf: (id: string) => string | undefined;
}) {
  const [ref, seen] = useSeen<HTMLLIElement>();
  const notices = useMyEInvoiceErrorNotices(invoice.id, seen);
  const [busy, setBusy] = useState<EInvoiceFileKind | null>(null);
  const [error, setError] = useState<string | null>(null);
  const number = invoiceNumberText(invoice);
  const words = standing(invoice, numberOf);
  // Another one stands in its place: its figures are not to be counted with the rest.
  const past = invoice.status === "REPLACED" && "text-ink-secondary";

  const open = async (kind: EInvoiceFileKind) => {
    setBusy(kind);
    setError(null);
    try {
      const file = await getMyEInvoiceFile(invoice.id, kind);
      window.open(file.url, "_blank", "noopener,noreferrer");
    } catch (failure: unknown) {
      setError(describeEInvoiceError(failure));
    } finally {
      setBusy(null);
    }
  };

  return (
    <li
      ref={ref}
      className="border-border-default text-note grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-8 gap-y-2 border-t py-3 @[46rem]:grid-cols-[minmax(0,1fr)_auto_auto]"
    >
      <div className="min-w-0 @[32rem]:row-span-2 @[46rem]:row-span-1">
        <p className={cn("text-support font-semibold tabular-nums", past)}>{number}</p>
        <p className="text-ink-secondary tabular-nums">Ngày {formatDate(invoice.issueDate)}</p>
        {words ? <p className="font-medium">{words}</p> : null}
        {notices.data?.length ? (
          <p>
            <Link href={orderHref} className={quietLink}>
              Có thông báo sai sót
            </Link>
          </p>
        ) : null}
      </div>
      <p
        className={cn("text-support text-right font-semibold whitespace-nowrap tabular-nums", past)}
      >
        {formatMoney(invoice.grandTotal)}
      </p>
      <div className="col-span-full flex gap-2 @[32rem]:col-span-1">
        {KINDS.map((kind) => (
          <Button
            key={kind}
            type="button"
            variant="outline"
            disabled={busy !== null}
            aria-label={`Tải ${kind} hóa đơn ${number}`}
            onClick={() => void open(kind)}
          >
            <FileDown aria-hidden="true" className="size-4" />
            {kind}
          </Button>
        ))}
      </div>
      {error ? (
        <p role="alert" className="text-danger-ink col-span-full">
          {error}
        </p>
      ) : null}
    </li>
  );
}
