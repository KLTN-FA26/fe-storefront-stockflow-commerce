"use client";

import { Check, Copy } from "lucide-react";
import { useEffect, useState } from "react";

import { toast } from "@/components/shared/Toast";
import { Button } from "@/components/ui/button";

interface CopyFieldButtonProps {
  /** What goes on the clipboard. */
  value: string;
  /** Names the field for the accessible label and the toast, e.g. "số tài khoản". */
  fieldName: string;
}

/** How long the button says that it has copied. */
const TICK_MS = 1_600;

/** A one-tap copy for something the customer must type elsewhere (a bank app). */
export function CopyFieldButton({ value, fieldName }: CopyFieldButtonProps) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), TICK_MS);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      toast.success(`Đã sao chép ${fieldName}`);
    } catch {
      // Clipboard can be blocked (insecure origin, permissions); the text stays visible to type.
      toast.error(
        `Không sao chép được ${fieldName}`,
        "Quý khách có thể chọn dòng chữ và sao chép bằng tay.",
      );
    }
  };

  const Icon = copied ? Check : Copy;
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className="text-ink-secondary hover:text-ink-primary size-11 shrink-0"
      onClick={() => void copy()}
      aria-label={`Sao chép ${fieldName}`}
    >
      <Icon aria-hidden className="size-4" />
    </Button>
  );
}
