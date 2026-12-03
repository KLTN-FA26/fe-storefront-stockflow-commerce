"use client";

import Link from "next/link";
import { Palette, RefreshCw } from "lucide-react";

import { Skeleton } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { STORE_ROUTES } from "@/constants";

import { usePrintConfig } from "../queries";
import { isPrintConfigUsable } from "../selectors";
import { ProductChatLink } from "./launcher-states";

/**
 * The design button of a variant's page (catalog §4.4, BR-14; by variant since kltn-docs 13 chốt lại 2026-12-02):
 * "Thiết kế" when the variant has a usable print configuration; otherwise the reason and the way to Sales. A variant
 * on the storefront without a template is shown all the same (Q14): the customer chats with Sales instead.
 */
export function DesignEntry({
  variantSlug,
  variantId,
  withSalesChat = true,
}: {
  variantSlug: string;
  /** The variant's id, when the page has it: the Sales chat is then about this variant without reading it again. */
  variantId?: string | undefined;
  /**
   * Offer "Chat với Sale" beside the reason. false where the page already offers it, so the
   * customer does not get it twice: the variant page's purchase panel quotes every customizable
   * product through the Sales chat.
   */
  withSalesChat?: boolean;
}) {
  const config = usePrintConfig(variantSlug, true);

  if (config.isPending) return <Skeleton className="min-h-11 w-full rounded-[var(--r-md)]" />;
  if (config.isError) {
    return (
      <Button
        type="button"
        variant="outline"
        className="min-h-11 rounded-[var(--r-md)]"
        onClick={() => void config.refetch()}
        disabled={config.isFetching}
      >
        <RefreshCw aria-hidden className="size-4" />
        Thử lại kiểm tra thiết kế
      </Button>
    );
  }
  if (config.data && isPrintConfigUsable(config.data)) {
    return (
      <Button asChild variant="outline" className="min-h-11 rounded-[var(--r-md)]">
        <Link href={STORE_ROUTES.design.newFor(variantSlug)}>
          <Palette aria-hidden className="size-4" />
          Thiết kế
        </Link>
      </Button>
    );
  }
  if (!withSalesChat) {
    return (
      <p className="text-ink-secondary self-center text-sm">Quy cách này chưa nhận thiết kế</p>
    );
  }
  return (
    <div className="space-y-2">
      <p className="text-ink-secondary text-sm">Quy cách này chưa nhận thiết kế</p>
      <ProductChatLink
        variantSlug={variantSlug}
        variantId={variantId}
        variant="outline"
        className="w-full px-0"
      />
    </div>
  );
}
