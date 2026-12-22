import { IBM_Plex_Sans, JetBrains_Mono } from "next/font/google";

import { BRAND } from "@/constants";

import { IS_DESIGN_MOCK, IS_MOCK } from "@/lib/config";
import { SITE_URL } from "@/content/metadata";

import { ToastProvider } from "@/components/shared/Toast";
import { ThemeProvider } from "@/components/theme-provider";
import { AppProviders } from "@/providers/app-providers";

import type { Metadata } from "next";

import "./globals.css";

/*
 * One family for the whole site, before and after signing in: headings, text and controls differ in size and weight
 * only. Its figures are all of one width, so amounts line up in a column. The vietnamese subset carries the stacked
 * marks (Ễ, Ẫ, ữ): with latin only they fell back to the system face.
 */
const plexSans = IBM_Plex_Sans({
  variable: "--font-sans",
  subsets: ["latin", "vietnamese"],
  axes: ["wdth"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: BRAND.name,
    template: `%s | ${BRAND.name}`,
  },
  description:
    "Ly giấy, ly nhựa và túi kraft in theo thiết kế riêng, cung cấp cho khách hàng doanh nghiệp. Thiết kế, nhận báo giá, ký hợp đồng và theo dõi đơn hàng trong một tài khoản.",
  applicationName: BRAND.name,
  icons: {
    icon: [{ url: BRAND.iconSrc, type: "image/png" }],
    shortcut: [{ url: BRAND.iconSrc, type: "image/png" }],
    apple: [{ url: BRAND.iconSrc, type: "image/png" }],
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="vi"
      // Between two pages the router turns the smooth scrolling off.
      data-scroll-behavior="smooth"
      className={`${plexSans.variable} ${jetbrainsMono.variable} h-full`}
      suppressHydrationWarning
    >
      <body className="flex min-h-full flex-col">
        <ThemeProvider>
          <AppProviders isMock={IS_MOCK} isDesignMock={IS_DESIGN_MOCK}>
            {children}
          </AppProviders>
          <ToastProvider />
        </ThemeProvider>
      </body>
    </html>
  );
}
