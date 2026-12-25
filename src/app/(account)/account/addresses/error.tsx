"use client";

import Link from "next/link";

import { cta } from "@/components/storefront/cta";
import { CompanyFrame } from "@/components/storefront/desk/company-frame";
import { PageNotice } from "@/components/storefront/page-notice";
import { STORE_ROUTES } from "@/constants";

/** Last-resort boundary for unexpected render errors; data errors are handled in the screens. */
export default function AddressesError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return (
    <CompanyFrame title="Sổ địa chỉ">
      <PageNotice
        title="Chưa mở được sổ địa chỉ"
        onRetry={retry}
        action={
          <Link href={STORE_ROUTES.account.home} className={cta({ look: "outline" })}>
            Về thông tin công ty
          </Link>
        }
      >
        Đã xảy ra lỗi ngoài dự kiến.{error.digest ? ` Mã tra cứu: ${error.digest}.` : ""}
      </PageNotice>
    </CompanyFrame>
  );
}
