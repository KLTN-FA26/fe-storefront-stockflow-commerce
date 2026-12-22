import type { Metadata } from "next";

import { ResetPasswordScreen } from "@/features/auth";

export const metadata: Metadata = { title: "Đặt mật khẩu mới", robots: { index: false } };

/** The reset e-mail's link: public, outside the session guard (the customer cannot sign in). */
export default function ResetPasswordPage() {
  return <ResetPasswordScreen />;
}
