import { Suspense } from "react";

import { LoginScreen } from "@/features/auth/components/login-screen";

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Đăng nhập",
  description:
    "Khách hàng doanh nghiệp đăng nhập để thiết kế, xem báo giá, hợp đồng và theo dõi đơn hàng.",
  robots: { index: false, follow: true },
};

export default function LoginPage() {
  return (
    // nuqs reads ?next: Suspense keeps the rest of the route static.
    <Suspense>
      <LoginScreen />
    </Suspense>
  );
}
