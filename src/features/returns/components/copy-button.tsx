"use client";

import { Copy } from "lucide-react";

import { toast } from "@/components/shared/Toast";
import { cta } from "@/components/storefront/cta";
import { cn } from "@/lib/cn";

/** Puts what the customer has to write on the cartons on the clipboard, as the one solid button of its view. */
export function CopyButton({
  text,
  what,
  children,
}: {
  text: string;
  /** Names it in the notice: "nội dung nhãn". */
  what: string;
  children: string;
}) {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`Đã sao chép ${what}`);
    } catch {
      // The clipboard can be blocked (insecure origin, permissions); the text stays there to be read and typed.
      toast.error(
        `Không sao chép được ${what}`,
        "Quý khách có thể chọn dòng chữ và sao chép bằng tay.",
      );
    }
  };
  return (
    <button
      type="button"
      className={cn(cta({ size: "screen" }), "cursor-pointer")}
      onClick={() => void copy()}
    >
      <Copy aria-hidden="true" className="size-5" />
      {children}
    </button>
  );
}
