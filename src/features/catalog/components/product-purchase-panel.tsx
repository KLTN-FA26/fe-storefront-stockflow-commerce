"use client";

import Link from "next/link";
import { MessageCircle, PenTool, ReceiptText } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";

interface ProductPurchasePanelProps {
  sku: string;
  /** The product's brand, on the panel's top line beside the SKU. */
  brandName?: string | undefined;
  /** The design feature's entry for the chosen SKU (composed by the page); absent for a product that cannot be customized. */
  designEntry?: ReactNode;
  /**
   * Shows what it is given only while the chosen SKU takes a design (composed by the page), so the panel does not
   * promise printing on a variant whose entry says it takes none yet.
   */
  whenDesignable?: ((children: ReactNode) => ReactNode) | undefined;
  /** Where the customer talks to Sales about this product. */
  chatHref: string;
}

function Note({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <li className="border-border-default text-ink-secondary flex items-center gap-2 rounded-[var(--r-md)] border px-3 py-2 text-xs sm:text-sm">
      <span className="text-accent shrink-0">{icon}</span>
      {children}
    </li>
  );
}

/**
 * What a customer can do on a product (kltn-docs 13 §4, BR-01): design one printed to their own artwork, or ask Sales.
 * The portal shows no price and takes no order (13, 14 BR-01 — decided 2026-11-04/05): Sales quote by the carton and
 * draw the order up from the accepted quote. Each variant is its own page (13, 2026-12-02): no picker here.
 */
export function ProductPurchasePanel({
  sku,
  brandName,
  designEntry,
  whenDesignable = (children) => children,
  chatHref,
}: ProductPurchasePanelProps) {
  return (
    <div className="border-border-default bg-bg-surface rounded-[var(--r-lg)] border shadow-[var(--sh-sm)]">
      <div className="border-border-default flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b px-4 py-3 text-sm">
        <span className="text-ink-secondary">
          {brandName ? (
            <>
              Thương hiệu: <span className="text-ink-primary font-medium">{brandName}</span>
            </>
          ) : null}
        </span>
        <span className="text-ink-secondary">
          SKU: <span className="text-accent font-mono font-semibold">{sku}</span>
        </span>
      </div>
      <div className="space-y-3 p-4">
        {designEntry ?? null}
        <ul className="grid gap-2 sm:grid-cols-2">
          <Note icon={<ReceiptText aria-hidden className="size-4" />}>Sale báo giá theo thùng</Note>
          {designEntry
            ? whenDesignable(
                <Note icon={<PenTool aria-hidden className="size-4" />}>
                  In logo theo thiết kế của bạn
                </Note>,
              )
            : null}
        </ul>
        <div className="bg-bg-subtle flex flex-wrap items-center gap-3 rounded-[var(--r-md)] px-3 py-2.5">
          <span className="bg-bg-surface text-accent border-border-default flex size-9 shrink-0 items-center justify-center rounded-full border">
            <MessageCircle aria-hidden className="size-4" />
          </span>
          <span className="text-ink-primary min-w-0 flex-1 text-sm font-semibold">
            Cần báo giá hoặc tư vấn?
          </span>
          <Button asChild variant="outline" className="min-h-10 rounded-[var(--r-md)]">
            <Link href={chatHref}>Chat tư vấn</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
