"use client";

import Link from "next/link";

import { CHAT_WITH_SALES, STORE_ROUTES } from "@/constants";
import { cta } from "@/components/storefront/cta";
import { DealSkeleton } from "@/components/storefront/desk/deal-skeleton";
import { DocketAhead } from "@/components/storefront/desk/docket";
import { FirstOne } from "@/components/storefront/desk/first-one";
import { NoPaperPage } from "@/components/storefront/desk/no-paper-page";
import { Notice } from "@/components/storefront/desk/notice";
import { PageNotice } from "@/components/storefront/page-notice";
import { cn } from "@/lib/cn";

import { describeError, isApiError } from "../errors";

/** Where an order will stand, while it is read. */
export const OrderDetailSkeleton = () => <DealSkeleton label="Đang tải đơn hàng" />;

/**
 * React Query pauses a fetch or its retries while the device is offline or the tab is hidden.
 * The query is still pending (no data, no error), so say why it is waiting instead of guessing.
 */
export function OrderWaitingNotice() {
  return (
    <Notice title="Đang chờ kết nối">
      Đơn hàng sẽ tự tải lại khi có mạng hoặc khi Quý khách quay lại trang này.
    </Notice>
  );
}

/** Query failure: separates "no customer profile" from network/4xx/5xx/contract errors. */
export function OrderLoadError({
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
        Tài khoản này chưa gắn với hồ sơ khách hàng nên chưa xem được đơn hàng.
      </PageNotice>
    );
  }
  return (
    <PageNotice title={title} onRetry={onRetry} retrying={retrying}>
      {describeError(error)}
    </PageNotice>
  );
}

/** A background refetch failed while earlier data is still on screen: keep it, but say so. */
export function OrderStaleNotice({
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
      Trang đang hiện dữ liệu đã tải trước đó. {describeError(error)}
    </Notice>
  );
}

const orderPage = { href: STORE_ROUTES.account.orders.list, label: "Đơn hàng" };

/** One order that could not be read: the way back to the list stays. */
export function OrderDetailError(props: {
  error: unknown;
  onRetry: () => void;
  retrying: boolean;
}) {
  return (
    <NoPaperPage back={orderPage} title="Đơn hàng">
      <OrderLoadError {...props} title="Chưa mở được đơn hàng này" />
    </NoPaperPage>
  );
}

/**
 * The BE answers 404 both for a wrong or foreign id and for an order back in DRAFT while its contract is redrawn (WF-02
 * FE-3, Q-12: a DRAFT order is not the customer's to see). The page cannot tell them apart, so it words both.
 */
export function OrderNotFound() {
  return (
    <NoPaperPage back={orderPage} title="Chưa xem được đơn hàng này">
      <PageNotice
        title="Có ba lý do thường gặp"
        action={
          <>
            <Link href={STORE_ROUTES.chat.new} className={cta()}>
              {CHAT_WITH_SALES}
            </Link>
            <Link href={orderPage.href} className={cta({ look: "outline" })}>
              Xem các đơn hàng
            </Link>
          </>
        }
      >
        Đường dẫn không đúng, đơn không thuộc tài khoản của Quý khách, hoặc chúng tôi đang lập lại
        hợp đồng cho đơn này.
      </PageNotice>
    </NoPaperPage>
  );
}

const PAPERS_AHEAD = {
  quote: "Giá theo số thùng, gửi tới đây để Quý khách trả lời.",
  contract: "Ký ngay trên trang bằng mã xác thực.",
  payments: "Chuyển khoản theo từng đợt của hợp đồng.",
  production: "Duyệt mẫu in, rồi chúng tôi in hàng loạt.",
  shipping: "Theo các đợt giao đã hẹn trong hợp đồng.",
  invoices: "Hóa đơn điện tử sau mỗi đợt giao.",
} as const;

/**
 * No order yet (SF-UX-28). There is no cart or checkout: an order is made when the customer accepts a quote, and a quote
 * is asked for a design, so the way forward is the goods one designs on. The page also shows what an order will hold,
 * for it is the first one a new customer sees.
 */
export function NoOrdersYet() {
  return (
    <div className="space-y-10 pt-3">
      <FirstOne
        title="Quý khách chưa có đơn hàng nào"
        goods={["Ly giấy trắng", "Ly nhựa trong", "Túi kraft nâu"]}
        action={
          <>
            <Link href={STORE_ROUTES.catalog.list} className={cta()}>
              Chọn mặt hàng
            </Link>
            <Link href={STORE_ROUTES.account.quotes.list} className={cta({ look: "outline" })}>
              Xem báo giá
            </Link>
          </>
        }
      >
        Quý khách chọn mặt hàng, thiết kế rồi yêu cầu báo giá. Đơn được lập khi Quý khách chấp nhận
        báo giá, và từ đó mọi giấy tờ của đơn nằm chung một chỗ.
      </FirstOne>
      <DocketAhead says={PAPERS_AHEAD} />
    </div>
  );
}

/** A view with nothing in it, as distinct from no orders at all. */
export function NoOrdersInView({ onShowAll }: { onShowAll: () => void }) {
  return (
    <PageNotice
      title="Không có đơn nào ở mục này"
      action={
        <button
          type="button"
          className={cn(cta({ look: "outline" }), "cursor-pointer")}
          onClick={onShowAll}
        >
          Xem tất cả đơn
        </button>
      }
    />
  );
}
