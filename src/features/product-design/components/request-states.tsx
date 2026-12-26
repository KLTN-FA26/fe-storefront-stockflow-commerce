"use client";

import Link from "next/link";

import { cta } from "@/components/storefront/cta";
import { DealSkeleton } from "@/components/storefront/desk/deal-skeleton";
import { NoPaperPage } from "@/components/storefront/desk/no-paper-page";
import { PageNotice } from "@/components/storefront/page-notice";

import { describeProjectError } from "../errors";
import { quotesPage } from "./request-cover";

export const QuoteRequestSkeleton = () => (
  <DealSkeleton label="Đang tải yêu cầu báo giá" papers={false} />
);

/** A wrong address, or another customer's request: the BE answers both alike. */
export function RequestNotFound() {
  return (
    <NoPaperPage back={quotesPage} title="Không tìm thấy yêu cầu báo giá">
      <PageNotice
        title="Có hai lý do thường gặp"
        action={
          <Link href={quotesPage.href} className={cta()}>
            Xem các báo giá
          </Link>
        }
      >
        Đường dẫn không đúng, hoặc yêu cầu không thuộc tài khoản của Quý khách.
      </PageNotice>
    </NoPaperPage>
  );
}

/** 5xx, the network or a page that broke: say so, and offer the retry. */
export function RequestReadError({
  error,
  onRetry,
  retrying,
}: {
  error: unknown;
  onRetry: () => void;
  retrying: boolean;
}) {
  return (
    <NoPaperPage back={quotesPage} title="Yêu cầu báo giá">
      <PageNotice title="Chưa mở được yêu cầu này" onRetry={onRetry} retrying={retrying}>
        {describeProjectError(error)}
      </PageNotice>
    </NoPaperPage>
  );
}
