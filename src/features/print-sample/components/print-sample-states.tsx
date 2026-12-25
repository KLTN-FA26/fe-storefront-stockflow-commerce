"use client";

import Link from "next/link";

import { cta } from "@/components/storefront/cta";
import { DealRowsSkeleton } from "@/components/storefront/desk/deal-row";
import { deskColumn } from "@/components/storefront/desk/desk-page";
import { FirstOne } from "@/components/storefront/desk/first-one";
import { OrderListFrame } from "@/components/storefront/desk/order-list-frame";
import { PageNotice } from "@/components/storefront/page-notice";
import { PRINT_SAMPLE_LABELS as L } from "@/constants/print-samples";
import { STORE_ROUTES } from "@/constants/routes";
import { onTone } from "@/constants/tones";
import { cn } from "@/lib/cn";
import { describePrintSampleError } from "@/lib/print-samples";

import css from "./sample-room.module.css";

/** The list while it is read: its cover as it will stay, and the shape of what comes. */
export function PrintSampleListSkeleton() {
  return (
    <OrderListFrame title={L.navLabel}>
      <div
        aria-hidden="true"
        className="grid animate-pulse gap-x-8 gap-y-10 pt-3 pb-12 motion-reduce:animate-none lg:grid-cols-2"
      >
        {[0, 1].map((one) => (
          <div key={one} className="grid gap-y-5">
            <span className="bg-bg-muted h-72 rounded-[var(--r-md)] lg:h-[24rem]" />
            <span className="bg-bg-muted h-7 w-3/5 rounded-[var(--r-sm)]" />
          </div>
        ))}
      </div>
      <DealRowsSkeleton label="Đang tải mẫu in" rows={2} />
    </OrderListFrame>
  );
}

/** A round while it is read: the window of its print and the slip beside it. */
export function SampleRoomSkeleton() {
  return (
    <div {...onTone("moss")} role="status" aria-label="Đang tải mẫu in" className="bg-bg-surface">
      <div aria-hidden="true" className={cn(deskColumn, css.room)}>
        <div className={css.stage}>
          <span className={cn(css.pane, "bg-bg-muted animate-pulse motion-reduce:animate-none")} />
          <span className={css.bar} />
        </div>
        <div
          data-sheet=""
          className={cn(css.slip, "bg-bg-surface grid min-h-[26rem] content-start")}
        >
          <span className="bg-bg-muted mt-14 h-9 w-4/5 rounded-[var(--r-sm)]" />
          <span className="bg-bg-muted mt-3 h-5 w-3/5 rounded-[var(--r-sm)]" />
          <span className="bg-bg-muted mt-10 h-11 w-2/5 rounded-[var(--r-sm)]" />
        </div>
      </div>
    </div>
  );
}

export function NoPrintSamplesYet() {
  return (
    <div className="pt-3">
      <FirstOne
        title="Quý khách chưa có mẫu in nào"
        goods={["Ly giấy kraft", "Túi kraft trắng", "Ly nhựa trong"]}
        action={
          <Link href={STORE_ROUTES.account.orders.list} className={cta()}>
            Xem đơn hàng
          </Link>
        }
      >
        Trước khi in hàng loạt, chúng tôi in mẫu và gửi ảnh để Quý khách duyệt tại đây.
      </FirstOne>
    </div>
  );
}

/** A query failed with nothing on screen: the refusal in the customer's words, and a retry. */
export function PrintSampleLoadError({
  error,
  onRetry,
  retrying,
}: {
  error: unknown;
  onRetry: () => void;
  retrying: boolean;
}) {
  return (
    <PageNotice title={L.loadError} onRetry={onRetry} retrying={retrying}>
      {describePrintSampleError(error)}
    </PageNotice>
  );
}
