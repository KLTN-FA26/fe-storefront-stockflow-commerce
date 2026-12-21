import type { Metadata } from "next";

import { ForgotPasswordScreen } from "@/features/auth";

export const metadata: Metadata = { title: "Quên mật khẩu", robots: { index: false } };

/** "Quên mật khẩu?" from the login page: public, outside the session guard. */
export default function ForgotPasswordPage() {
  return <ForgotPasswordScreen />;
}
