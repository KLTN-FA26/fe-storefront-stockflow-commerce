"use client";

import Link from "next/link";

import { STORE_ROUTES } from "@/constants";
import { cta } from "@/components/storefront/cta";
import { DealRowsSkeleton } from "@/components/storefront/desk/deal-row";
import { DeskCover, deskColumn } from "@/components/storefront/desk/desk-page";
import { NoPaperPage } from "@/components/storefront/desk/no-paper-page";
import { OrderListFrame } from "@/components/storefront/desk/order-list-frame";
import { PageNotice } from "@/components/storefront/page-notice";
import { hasErrorCode } from "@/lib/api/describe-error";
import { cn } from "@/lib/cn";
import { describeReturnError } from "@/lib/returns";

/** The list while it is read, under its own cover. */
export function ReturnListSkeleton() {
  return (
    <OrderListFrame title="Trả hàng">
      <DealRowsSkeleton label="Đang tải yêu cầu trả hàng" />
    </OrderListFrame>
  );
}

/** One return while it is read: its cover, the claim with its photos, the slip. */
export function ReturnDetailSkeleton() {
  const bar = "bg-bg-subtle rounded-[var(--r-sm)]";
  return (
    <div data-full="" role="status" aria-label="Đang tải yêu cầu trả hàng">
      <DeskCover tone="moss">
        <div aria-hidden="true" className="flex min-h-[20rem] flex-col lg:min-h-[23rem]">
          <span className={cn(bar, "mt-12 h-14 w-full max-w-[32rem]")} />
          <span className={cn(bar, "mt-4 h-5 w-64")} />
          <span className={cn(bar, "mt-auto h-13 w-52")} />
        </div>
      </DeskCover>
      <div
        aria-hidden="true"
        className={cn(
          deskColumn,
          "grid gap-x-16 gap-y-12 pt-10 pb-20 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start",
        )}
      >
        <div className="space-y-12">
          <span className={cn(bar, "block h-12")} />
          <span className={cn(bar, "block h-8 w-3/5")} />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {[0, 1].map((one) => (
              <span key={one} className={cn(bar, "aspect-[4/5]")} />
            ))}
          </div>
        </div>
        <span className={cn(bar, "h-72")} />
      </div>
    </div>
  );
}

/** A query failed with nothing on screen; "no customer profile" is no fault of the network and offers no retry. */
export function ReturnLoadError({
  title = "Chưa tải được yêu cầu trả hàng",
  error,
  onRetry,
  retrying,
}: {
  title?: string;
  error: unknown;
  onRetry: () => void;
  retrying: boolean;
}) {
  if (hasErrorCode(error, "CUSTOMER_NOT_FOUND")) {
    return (
      <PageNotice alert title="Chưa có hồ sơ khách hàng">
        Tài khoản này chưa gắn với hồ sơ khách hàng nên chưa xem được yêu cầu trả hàng.
      </PageNotice>
    );
  }
  return (
    <PageNotice title={title} onRetry={onRetry} retrying={retrying}>
      {describeReturnError(error)}
    </PageNotice>
  );
}

const returnList = { href: STORE_ROUTES.account.returns.list, label: "Trả hàng" };

export function ReturnDetailError(props: {
  error: unknown;
  onRetry: () => void;
  retrying: boolean;
}) {
  return (
    <NoPaperPage back={returnList} title="Yêu cầu trả hàng">
      <ReturnLoadError {...props} title="Chưa mở được yêu cầu này" />
    </NoPaperPage>
  );
}

/** A wrong address, or a return of another customer: the BE answers both alike. */
export function ReturnNotFound() {
  return (
    <NoPaperPage back={returnList} title="Không tìm thấy yêu cầu trả hàng">
      <p className="text-read max-w-[36em] text-pretty">
        Đường dẫn có thể không đúng, hoặc yêu cầu không thuộc tài khoản của Quý khách.
      </p>
      <Link href={returnList.href} className={cn(cta({ look: "outline" }), "mt-6")}>
        Xem các yêu cầu trả hàng
      </Link>
    </NoPaperPage>
  );
}

/** A view with nothing in it, as distinct from no returns at all. */
export function NoReturnsInView({ onShowAll }: { onShowAll: () => void }) {
  return (
    <PageNotice
      title="Không có yêu cầu nào ở mục này"
      action={
        <button
          type="button"
          className={cn(cta({ look: "outline" }), "cursor-pointer")}
          onClick={onShowAll}
        >
          Xem tất cả yêu cầu
        </button>
      }
    />
  );
}
