"use client";

import Link from "next/link";

import { APP_ROUTES, CHAT_WITH_SALES, STORE_ROUTES } from "@/constants";
import { cta } from "@/components/storefront/cta";
import { CoverGoods } from "@/components/storefront/desk/cover-goods";
import { deskColumn } from "@/components/storefront/desk/desk-page";
import { PageNotice } from "@/components/storefront/page-notice";
import { ProductGridSkeleton } from "@/components/storefront/product-grid";
import { loginUrl } from "@/lib/auth/safe-next";
import { cn } from "@/lib/cn";

import { describeCatalogError } from "../errors";
import { KIND_NAMES } from "../kinds";
import { CatalogCover, CatalogSentence } from "./catalog-cover";

/** What stands under a cover of the catalogue. */
export const catalogBody = cn(deskColumn, "pt-9 pb-20");

/** The first kind of goods, while they are read: its heading's place too, so nothing moves down when it comes. */
export function KindSkeleton() {
  return (
    <>
      <p aria-hidden="true" className="text-sub mb-4 font-semibold">
        <span className="text-section bg-bg-muted rounded-[var(--r-sm)] text-transparent">
          {KIND_NAMES["ly-giay"]}
        </span>
      </p>
      <ProductGridSkeleton />
    </>
  );
}

/** The catalogue before it is known who looks at it. */
export function CatalogLoading() {
  return (
    <div data-full="">
      <CatalogCover title="Danh mục đặt in" foot={<div className="h-12" />}>
        <CatalogSentence />
      </CatalogCover>
      <div className={catalogBody}>
        <KindSkeleton />
      </div>
    </div>
  );
}

/** A search before it is known who looks at it, or what is searched. */
export function SearchLoading() {
  return (
    <div data-full="">
      <CatalogCover title="Tìm sản phẩm">
        <p className="flex min-h-11 items-center">Đang tìm...</p>
      </CatalogCover>
      <div className={catalogBody}>
        <ProductGridSkeleton />
      </div>
    </div>
  );
}

/**
 * The catalogue is behind a login: no price or stock for a visitor (kltn-docs 13 BR-02).
 * `from` is where to come back after signing in (the search, the product), as `/login?next=`.
 */
export function SignInRequired({ from }: { from: string }) {
  return (
    <div data-full="">
      <CatalogCover
        title="Danh mục đặt in"
        aside={
          <CoverGoods
            goods={[
              { said: [KIND_NAMES["ly-giay"]] },
              { said: [KIND_NAMES["ly-nhua"]] },
              { said: [KIND_NAMES["tui-giay"]] },
            ]}
          />
        }
      >
        <CatalogSentence />
      </CatalogCover>
      <div className={catalogBody}>
        <PageNotice
          title="Đăng nhập để xem sản phẩm"
          action={
            <>
              <Link href={loginUrl(from)} className={cta({ size: "screen" })}>
                Đăng nhập
              </Link>
              {/* A business with no account asks for one (KE-HOACH sales owner §10.7). */}
              <Link
                href={APP_ROUTES.openAccount}
                className={cta({ size: "screen", look: "outline" })}
              >
                Gửi yêu cầu mở tài khoản
              </Link>
            </>
          }
        >
          Danh mục dành cho doanh nghiệp đã có tài khoản: xem từng quy cách, tự thiết kế và hỏi báo
          giá.
        </PageNotice>
      </div>
    </div>
  );
}

export function CatalogLoadError({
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
  return (
    <PageNotice title={title} onRetry={onRetry} retrying={retrying}>
      {describeCatalogError(error)}
    </PageNotice>
  );
}

/** The storefront lists no variant at all yet. */
export function NoProducts() {
  return (
    <PageNotice
      title="Chưa có sản phẩm nào"
      action={
        <Link href={STORE_ROUTES.chat.list} className={cta({ look: "outline" })}>
          {CHAT_WITH_SALES}
        </Link>
      }
    >
      Danh mục đang được cập nhật. Quý khách nhắn cho chúng tôi sản phẩm cần in.
    </PageNotice>
  );
}
