"use client";

import { useState } from "react";
import { FileDown } from "lucide-react";

import { Button } from "@/components/ui/button";
import { describeApiError } from "@/lib/api/describe-error";
import { saveFromLink } from "@/lib/documents";

import { getMyOrderContractDocument } from "../contract-api";

/**
 * Downloads the contract's file: the signed copy once signed (with the "ĐÃ KÝ" boxes), `copy="sent"`
 * for the PDF as Sales sent it, or `copy="original"` for the digitally signed original. The BE
 * answers a short-lived signed link, which the browser saves on the spot; no tab is opened.
 * `variant="link"` is the small secondary form, for the original next to the signed copy.
 */
export function ContractDownloadButton({
  orderId,
  contractNumber,
  copy,
  label,
  variant = "outline",
}: {
  orderId: string;
  contractNumber: string;
  copy?: "sent" | "original";
  label: string;
  variant?: "outline" | "default" | "link";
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
        disabled={busy}
        onClick={open}
        aria-label={`${label} ${contractNumber}`}
      >
        <FileDown aria-hidden className="size-4" />
        {busy ? "Đang tải..." : label}
      </Button>
      {error ? (
        <p role="alert" className="text-danger-ink text-note">
          {error}
        </p>
      ) : null}
    </div>
  );
}
