"use client";

import Link from "next/link";

import { CHAT_WITH_SALES, STORE_ROUTES } from "@/constants";
import { cta } from "@/components/storefront/cta";
import { DealRowsSkeleton } from "@/components/storefront/desk/deal-row";
import { DealSkeleton } from "@/components/storefront/desk/deal-skeleton";
import { FirstOne } from "@/components/storefront/desk/first-one";
import { NoPaperPage } from "@/components/storefront/desk/no-paper-page";
import { Notice } from "@/components/storefront/desk/notice";
import { PageNotice } from "@/components/storefront/page-notice";
import { cn } from "@/lib/cn";

import { describeQuoteError, isApiError } from "../errors";

export const QuoteListSkeleton = () => (
  <DealRowsSkeleton label="Đang tải danh sách báo giá" rows={3} />
);

export const QuoteDetailSkeleton = () => <DealSkeleton label="Đang tải báo giá" />;

/** A query failed with nothing on screen: no customer profile, or a 4xx/5xx/network/contract error. */
export function QuoteLoadError({
  title,
  error,
  onRetry,
  retrying,
}: {
  title: string;
  error: unknown;
  onRetry: () => void;
  retrying: boolean;
}) {
  if (isApiError(error) && error.code === "CUSTOMER_NOT_FOUND") {
    return (
      <PageNotice alert title="Chưa có hồ sơ khách hàng">
        Tài khoản này chưa gắn với hồ sơ khách hàng nên chưa xem được báo giá.
      </PageNotice>
    );
  }
  return (
    <PageNotice title={title} onRetry={onRetry} retrying={retrying}>
      {describeQuoteError(error)}
    </PageNotice>
  );
}

/** A background refetch failed while earlier data is still shown: keep it, but say so. */
export function QuoteStaleNotice({
  error,
  onRetry,
  retrying,
}: {
  error: unknown;
  onRetry: () => void;
  retrying: boolean;
}) {
  return (
    <Notice title="Chưa cập nhật được dữ liệu mới nhất" onRetry={onRetry} retrying={retrying}>
      Trang đang hiện dữ liệu đã tải trước đó. {describeQuoteError(error)}
    </Notice>
  );
}

const quotePage = { href: STORE_ROUTES.account.quotes.list, label: "Báo giá" };

/** One quote that could not be read: the way back to the list stays. */
export function QuoteDetailError(props: {
  error: unknown;
  onRetry: () => void;
  retrying: boolean;
}) {
  return (
    <NoPaperPage back={quotePage} title="Báo giá">
      <QuoteLoadError {...props} title="Chưa mở được báo giá này" />
    </NoPaperPage>
  );
}

/** A wrong address, a quote not sent yet or another customer's: the BE answers all three alike. */
export function QuoteNotFound() {
  return (
    <NoPaperPage back={quotePage} title="Không tìm thấy báo giá">
      <PageNotice
        title="Có ba lý do thường gặp"
        action={
          <>
            <Link href={STORE_ROUTES.chat.new} className={cta()}>
              {CHAT_WITH_SALES}
            </Link>
            <Link href={quotePage.href} className={cta({ look: "outline" })}>
              Xem các báo giá
            </Link>
          </>
        }
      >
        Đường dẫn không đúng, báo giá chưa được gửi, hoặc báo giá không thuộc tài khoản của Quý
        khách.
      </PageNotice>
    </NoPaperPage>
  );
}

/** No quote at all yet: quotes come from a quote request on an approved design, or from chat. */
export function NoQuotesYet() {
  return (
    <FirstOne
      title="Quý khách chưa có báo giá nào"
      goods={["Túi kraft trắng", "Ly giấy trắng", "Ly nhựa PP"]}
      action={
        <>
          <Link href={STORE_ROUTES.design.projects} className={cta()}>
            Mở dự án thiết kế
          </Link>
          <Link href={STORE_ROUTES.chat.new} className={cta({ look: "outline" })}>
            {CHAT_WITH_SALES}
          </Link>
        </>
      }
    >
      Quý khách gửi yêu cầu từ một thiết kế đã duyệt, hoặc nhắn cho chúng tôi. Báo giá sẽ hiện tại
      đây.
    </FirstOne>
  );
}

/** Quotes exist, but none with the chosen status. */
export function NoQuotesForFilter({ onClear }: { onClear: () => void }) {
  return (
    <PageNotice
      title="Không có báo giá nào ở mục này"
      action={
        <button
          type="button"
          className={cn(cta({ look: "outline" }), "cursor-pointer")}
          onClick={onClear}
        >
          Xem tất cả báo giá
        </button>
      }
    />
  );
}
