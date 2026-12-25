"use client";

import Link from "next/link";

import { cta } from "@/components/storefront/cta";
import { DeskCover, DeskTitle, deskColumn } from "@/components/storefront/desk/desk-page";
import { Notice } from "@/components/storefront/desk/notice";
import { PageNotice } from "@/components/storefront/page-notice";
import { SITE_PAGES } from "@/constants/site-pages";
import { cn } from "@/lib/cn";
import { formatDate, formatTime } from "@/lib/format/date";

import { useContractVerification } from "../contract-signing-queries";
import { ContractFileCheck } from "./contract-file-check";

import type { Verification } from "../contract-signing-schemas";
import type { ReactNode } from "react";

const NAME = "Xác minh hợp đồng";

/** The page of a contract one holds on paper or as a file: what is known of it large on its cover. */
export function VerificationPage({
  found,
  about,
  children,
}: {
  /** What was found out; before that the page has only its name. */
  found?: string;
  about?: string | undefined;
  children: ReactNode;
}) {
  return (
    <div data-full="">
      <DeskCover tone="moss" className="pt-10">
        {found ? <p className="text-support text-ink-secondary">{NAME}</p> : null}
        <DeskTitle className="mt-1">{found ?? NAME}</DeskTitle>
        {about ? (
          <p className="text-support text-ink-secondary mt-2 tabular-nums">{about}</p>
        ) : null}
      </DeskCover>
      <div className={cn(deskColumn, "pt-10 pb-20")}>{children}</div>
    </div>
  );
}

export function VerificationSkeleton() {
  return (
    <VerificationPage>
      <div role="status" aria-label="Đang xác minh hợp đồng">
        <span
          aria-hidden="true"
          className="bg-bg-subtle block h-80 max-w-[60rem] animate-pulse rounded-[var(--r-sm)] motion-reduce:animate-none"
        />
      </div>
    </VerificationPage>
  );
}

export function VerificationFailed({
  onRetry,
  retrying = false,
}: {
  onRetry: () => void;
  retrying?: boolean;
}) {
  return (
    <VerificationPage>
      <PageNotice title="Chưa tải được kết quả xác minh" onRetry={onRetry} retrying={retrying}>
        Quý khách kiểm tra kết nối mạng rồi thử lại.
      </PageNotice>
    </VerificationPage>
  );
}

/** One side of the contract as on its last page: who, over the line it signed on; the seller's stamp lies across it. */
function Signed({
  side,
  name,
  at,
  stamped = false,
}: {
  side: string;
  name?: string | undefined;
  at?: string | null | undefined;
  stamped?: boolean;
}) {
  return (
    <section aria-label={side} className="flex min-w-0 flex-col">
      <p className="text-note text-ink-secondary">{side}</p>
      <p className="text-support font-semibold text-balance">{name ?? "Chưa có tên"}</p>
      <div className="border-ink-primary relative mt-auto border-b pt-20 pb-2">
        {at && stamped ? (
          <span
            aria-hidden="true"
            className="border-print-brick text-print-brick text-sub absolute bottom-9 left-0 -rotate-3 rounded-[var(--r-sm)] border-2 px-5 py-1 font-semibold"
          >
            Đã ký
          </span>
        ) : null}
        <p className={cn("text-note tabular-nums", !at && "text-ink-secondary")}>
          {at ? (
            <time dateTime={at}>
              Ký lúc {formatTime(at)} ngày {formatDate(at)}
            </time>
          ) : (
            "Chưa có thời điểm ký"
          )}
        </p>
      </div>
    </section>
  );
}

/** What the contract is to a reader today: signed by both, unless it has ended since. */
function verdict({ status, customerSignedAt, companySignedAt }: Verification): string {
  if (status === "CANCELLED") return "Hợp đồng này đã hủy";
  if (status === "LIQUIDATED") return "Hợp đồng này đã thanh lý";
  return customerSignedAt && companySignedAt
    ? "Hai bên đã ký hợp đồng này"
    : "Hợp đồng này có trong hệ thống";
}

/**
 * The public page behind the code on a signed contract: whoever holds the paper reads whose it is and when each side
 * signed, and checks a file against it. The BE tells no amounts and no person here, only the two companies.
 */
export function ContractVerificationScreen({ code }: { code: string }) {
  const query = useContractVerification(code);
  if (query.isPending) return <VerificationSkeleton />;
  if (query.isError)
    return <VerificationFailed onRetry={() => void query.refetch()} retrying={query.isFetching} />;
  const contract = query.data;
  if (!contract)
    return (
      <VerificationPage found="Không tìm thấy hợp đồng này">
        <PageNotice
          alert
          title="Quý khách kiểm tra lại mã trên hợp đồng"
          action={
            <Link href={SITE_PAGES.contact.href} className={cta({ look: "outline" })}>
              Liên hệ
            </Link>
          }
        >
          Mã không đúng, hoặc hợp đồng chưa đủ chữ ký của hai bên. Mã xác minh nằm ở trang cuối của
          hợp đồng đã ký.
        </PageNotice>
      </VerificationPage>
    );
  const { contractNumber, revision, documentSha256 } = contract;
  return (
    <VerificationPage
      found={verdict(contract)}
      about={[contractNumber, revision != null ? `bản ${revision}` : null]
        .filter(Boolean)
        .join(" · ")}
    >
      <div className="grid items-start gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="space-y-8">
          <article
            aria-label="Kết quả xác minh hợp đồng"
            data-sheet=""
            className="bg-bg-surface text-ink-primary px-8 pt-7 pb-10 shadow-[var(--sh-leaf)]"
          >
            <h2 className="border-border-default text-section border-b pb-4 font-semibold">
              Hợp đồng mua bán
            </h2>
            <div className="mt-6 grid gap-x-12 gap-y-10 sm:grid-cols-2">
              <Signed
                side="Bên bán"
                name={contract.sellerName}
                at={contract.companySignedAt}
                stamped
              />
              <Signed side="Bên mua" name={contract.buyerName} at={contract.customerSignedAt} />
            </div>
          </article>
          {contract.testCertificate ? (
            <Notice title="Chữ ký số của bên bán dùng chứng thư thử nghiệm">
              Chứng thư số dùng thử của hệ thống, không do tổ chức cung cấp dịch vụ chứng thực chữ
              ký số cấp.
            </Notice>
          ) : null}
          {documentSha256 ? (
            <dl className="text-note">
              <dt className="text-ink-secondary">Mã nhận dạng tệp (SHA-256)</dt>
              <dd className="break-all">{documentSha256}</dd>
            </dl>
          ) : null}
        </div>
        <ContractFileCheck code={code} />
      </div>
    </VerificationPage>
  );
}
