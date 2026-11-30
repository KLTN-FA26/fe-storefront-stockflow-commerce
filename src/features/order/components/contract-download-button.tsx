"use client";

import { useState } from "react";
import { FileDown } from "lucide-react";

import { Button } from "@/components/ui/button";
import { describeApiError } from "@/lib/api/describe-error";
import { cn } from "@/lib/cn";
import { saveFromLink } from "@/lib/documents";

import { getMyOrderContractDocument } from "../contract-api";

/**
 * Downloads the contract's file: the signed copy once signed, or `copy="sent"` for the PDF as Sales
 * sent it. The BE answers a short-lived signed link, which the browser saves on the spot; no tab is
 * opened.
 */
export function ContractDownloadButton({
  orderId,
  contractNumber,
  copy,
  label,
  variant = "outline",
  className,
}: {
  orderId: string;
  contractNumber: string;
  copy?: "sent";
  label: string;
  variant?: "outline" | "default";
  className?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const open = () => {
    setBusy(true);
    setError(null);
    getMyOrderContractDocument(orderId, copy)
      .then((link) => saveFromLink(link.url))
      .catch((failure: unknown) => setError(describeApiError(failure)))
      .finally(() => setBusy(false));
  };
  return (
    <div className="space-y-1">
      <Button
        type="button"
        variant={variant}
        className={cn("min-h-11 w-full rounded-[var(--r-md)] px-4", className)}
        disabled={busy}
        onClick={open}
        aria-label={`${label} ${contractNumber}`}
      >
        <FileDown aria-hidden className="mr-2 size-4" />
        {busy ? "Đang tải..." : label}
      </Button>
      {error ? (
        <p role="alert" className="text-danger-ink text-sm">
          {error}
        </p>
      ) : null}
    </div>
  );
}
