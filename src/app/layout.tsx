import { BRAND } from "@/constants";

import { IS_DESIGN_MOCK, IS_MOCK } from "@/lib/config";
import { SITE_DESCRIPTION, SITE_URL } from "@/content/metadata";

import { SessionMark } from "@/components/session-mark";
import { ToastProvider } from "@/components/shared/Toast";
import { ThemeProvider } from "@/components/theme-provider";
import { WearTried } from "@/components/wear-tried";
import { AppProviders } from "@/providers/app-providers";

import { fontVariables } from "./fonts";

import type { Metadata } from "next";

import "./globals.css";
// The shop's frame (storefront-shell.tsx). With every page: the 404 page stands in it and travels unseen with all of them.
import "@/components/storefront/pointer.css";
import "@/components/storefront/shell/shell.css";
import "@/components/storefront/shell/first-paint.module.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: BRAND.shortName,
    template: `%s | ${BRAND.shortName}`,
  },
  description: SITE_DESCRIPTION,
  applicationName: BRAND.shortName,
  // A search result may show a page's picture as large as it likes; what is not to be found says so itself.
  robots: { "max-image-preview": "large" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="vi"
      // Between two pages the router turns the smooth scrolling off.
      data-scroll-behavior="smooth"
      className={`${fontVariables} h-full`}
      suppressHydrationWarning
    >
      <body className="flex min-h-full flex-col">
        <ThemeProvider>
          <AppProviders isMock={IS_MOCK} isDesignMock={IS_DESIGN_MOCK}>
            <SessionMark />
            <WearTried />
            {children}
          </AppProviders>
          <ToastProvider />
        </ThemeProvider>
      </body>
    </html>
  );
}
