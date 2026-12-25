import { OpenAccountScreen } from "@/features/lead";
import { pageMetadata } from "@/content/metadata";

export const metadata = pageMetadata("/mo-tai-khoan", {
  title: "Mở tài khoản doanh nghiệp",
  description:
    "Để nhận báo giá, doanh nghiệp gửi thông tin và nhu cầu đặt in ly, túi kraft; nhân viên kinh doanh liên hệ, xác minh mã số thuế và mở tài khoản.",
});

/** Public (session guard: PUBLIC_PATHS): a business that is not a customer yet asks Sales for an account. */
export default function OpenAccountPage() {
  return <OpenAccountScreen />;
}
