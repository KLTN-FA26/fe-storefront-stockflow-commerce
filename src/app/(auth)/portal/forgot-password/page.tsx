import type { Metadata } from "next";

import { ForgotPasswordScreen } from "@/features/auth";

export const metadata: Metadata = {
  title: "Quên mật khẩu",
  description: "Khách hàng nhập email đăng nhập để nhận liên kết đặt lại mật khẩu.",
  robots: { index: false },
};

/** "Quên mật khẩu?" from the login page: public, outside the session guard. */
export default function ForgotPasswordPage() {
  return <ForgotPasswordScreen />;
}
