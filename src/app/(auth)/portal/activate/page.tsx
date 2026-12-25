import type { Metadata } from "next";

import { ActivationScreen } from "@/features/auth";

export const metadata: Metadata = {
  title: "Kích hoạt tài khoản",
  description: "Trang đặt mật khẩu cho tài khoản mới, mở từ liên kết trong email kích hoạt.",
  robots: { index: false },
};

/** The invitation e-mail's link: public, outside the session guard (the contact has no password yet). */
export default function PortalActivatePage() {
  return <ActivationScreen />;
}
