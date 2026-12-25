"use client";

import { CompanyFrame } from "@/components/storefront/desk/company-frame";
import { PageNotice } from "@/components/storefront/page-notice";

export default function CreditRequestError({ retry }: { error: Error; retry: () => void }) {
  return (
    <CompanyFrame title="Đề nghị cấp hạn mức">
      <PageNotice title="Chưa mở được đề nghị này" onRetry={retry}>
        Đã xảy ra lỗi ngoài dự kiến. Vui lòng thử lại sau ít phút.
      </PageNotice>
    </CompanyFrame>
  );
}
