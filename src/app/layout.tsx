import { Bricolage_Grotesque, Inter, Inter_Tight, JetBrains_Mono } from "next/font/google";

import { BRAND } from "@/constants";

import { IS_DESIGN_MOCK, IS_MOCK } from "@/lib/config";
import { SITE_URL } from "@/content/metadata";

import { ToastProvider } from "@/components/shared/Toast";
import { ThemeProvider } from "@/components/theme-provider";
import { AppProviders } from "@/providers/app-providers";

import type { Metadata } from "next";

import "./globals.css";

// The vietnamese subset carries the stacked marks (Ễ, Ẫ, ữ): with latin only they fell back to the system face.
const inter = Inter({
  variable: "--font-sans",
  subsets: ["latin", "vietnamese"],
  display: "swap",
});

const interTight = Inter_Tight({
  variable: "--font-display",
  subsets: ["latin", "vietnamese"],
  weight: ["600", "700"],
  display: "swap",
});

/**
 * The headings of the public pages (landing script §3): set apart from Inter at large sizes, OFL, with a vietnamese
 * subset. The account area keeps Inter Tight.
 */
const bricolage = Bricolage_Grotesque({
  variable: "--font-public",
  subsets: ["latin", "vietnamese"],
  weight: ["600", "700"],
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
    default: `${BRAND.name} — Storefront`,
    template: `%s — ${BRAND.name}`,
  },
  description:
    "Ly giấy, ly nhựa và túi kraft in theo thiết kế của doanh nghiệp, bán theo thùng. Thiết kế, nhận báo giá, ký hợp đồng và theo dõi đơn hàng trong một tài khoản.",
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
      className={`${inter.variable} ${interTight.variable} ${bricolage.variable} ${jetbrainsMono.variable} h-full`}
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
