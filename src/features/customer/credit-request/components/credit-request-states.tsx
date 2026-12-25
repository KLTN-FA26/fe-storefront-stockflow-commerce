import Link from "next/link";

import { cta } from "@/components/storefront/cta";
import { CompanyFrame } from "@/components/storefront/desk/company-frame";
import { PageNotice } from "@/components/storefront/page-notice";
import { STORE_ROUTES } from "@/constants";

import type { ReactNode } from "react";

/** The cover and the two columns every state of a request stands in: what was asked, and our answer over the cover's edge. */
export function CreditRequestFrame({
  head,
  answer,
  children,
}: {
  head?: ReactNode;
  answer?: ReactNode;
  children: ReactNode;
}) {
  return (
    <CompanyFrame title="Đề nghị cấp hạn mức" head={head}>
      <div className="grid items-start gap-x-14 gap-y-12 lg:grid-cols-[minmax(0,1fr)_28.5rem]">
        {answer ? (
          <div className="relative lg:col-start-2 lg:row-start-1 lg:-mt-36">{answer}</div>
        ) : null}
        <div className="lg:col-start-1 lg:row-start-1">{children}</div>
      </div>
    </CompanyFrame>
  );
}

const bar = "bg-bg-muted block max-w-full rounded-[var(--r-sm)]";

export function CreditRequestSkeleton() {
  return (
    <CreditRequestFrame
      answer={
        <div
          data-sheet=""
          className="bg-bg-surface min-h-[16rem] px-7 pt-7 shadow-[var(--sh-leaf)]"
        >
          <span aria-hidden="true" className="block animate-pulse motion-reduce:animate-none">
            <span className={`${bar} h-6 w-32`} />
            <span className={`${bar} mt-10 h-9 w-56`} />
            <span className={`${bar} mt-3 h-5 w-72`} />
          </span>
        </div>
      }
    >
      <div role="status" aria-label="Đang tải đề nghị">
        <span aria-hidden="true" className="block animate-pulse motion-reduce:animate-none">
          <span className={`${bar} h-6 w-48`} />
          <span className={`${bar} mt-6 h-10 w-[30rem]`} />
          <span className={`${bar} mt-4 h-5 w-96`} />
        </span>
      </div>
    </CreditRequestFrame>
  );
}

export function CreditRequestNotFound() {
  return (
    <CreditRequestFrame>
      <PageNotice
        title="Không tìm thấy đề nghị"
        action={
          <Link href={STORE_ROUTES.account.home} className={cta()}>
            Về thông tin công ty
          </Link>
        }
      >
        Đề nghị không tồn tại hoặc không thuộc tài khoản của Quý khách.
      </PageNotice>
    </CreditRequestFrame>
  );
}
