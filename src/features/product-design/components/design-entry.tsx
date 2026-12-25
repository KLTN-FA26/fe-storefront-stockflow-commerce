"use client";

import { RefreshCw } from "lucide-react";
import Link from "next/link";

import { STORE_ROUTES } from "@/constants";
import { cta } from "@/components/storefront/cta";
import { cn } from "@/lib/cn";

import { usePrintConfig } from "../queries";
import { isPrintConfigUsable } from "../selectors";
import { DesignNowButton } from "./design-now-button";

/**
 * What a customer can do on a variant's page (catalog §4.4, BR-14; by variant since kltn-docs 13 chốt lại 2026-12-02):
 * design it when it has a usable print configuration, and ask us for a price either way. A variant on the storefront
 * without a template is shown all the same (Q14): asking is then the one thing to do, and it says why.
 */
export function DesignEntry({
  variantSlug,
  variantId,
}: {
  variantSlug: string;
  variantId: string;
}) {
  const config = usePrintConfig(variantSlug, true);
  const designable = Boolean(config.data && isPrintConfigUsable(config.data));
  const refused = config.isSuccess && !designable;

  return (
    <>
      {config.isPending ? (
        <span
          role="status"
          aria-label="Đang kiểm tra quy cách này có nhận thiết kế không"
          className="bg-ink-primary/10 h-13 w-44 animate-pulse rounded-[var(--r-sm)] motion-reduce:animate-none"
        />
      ) : null}
      {designable ? (
        <DesignNowButton variantSlug={variantSlug} size="screen">
          Thiết kế ngay
        </DesignNowButton>
      ) : null}
      {config.isError ? (
        <button
          type="button"
          className={cn(cta({ size: "screen" }), "cursor-pointer disabled:opacity-60")}
          onClick={() => void config.refetch()}
          disabled={config.isFetching}
        >
          <RefreshCw aria-hidden className="size-5" />
          Thử lại kiểm tra thiết kế
        </button>
      ) : null}
      <Link
        href={STORE_ROUTES.chat.about("VARIANT", variantId)}
        className={cta({ size: "screen", look: refused ? "solid" : "outline" })}
      >
        Hỏi báo giá
      </Link>
      {refused ? (
        <p className="text-support text-ink-secondary">Quy cách này chưa nhận thiết kế</p>
      ) : null}
    </>
  );
}
