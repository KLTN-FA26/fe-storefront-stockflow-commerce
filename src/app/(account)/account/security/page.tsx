import { CompanyFrame } from "@/components/storefront/desk/company-frame";
import { ChangePasswordForm } from "@/features/customer/security/components/change-password-form";

export default function SecurityPage() {
  return (
    <CompanyFrame title="Đổi mật khẩu">
      <ChangePasswordForm />
    </CompanyFrame>
  );
}
