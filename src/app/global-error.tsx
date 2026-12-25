"use client";

import { PageError } from "@/components/storefront/page-error";

import { fontVariables } from "./fonts";

import "./globals.css";

/** The last resort, when the frame around every page failed: it stands for the whole document, so it brings its own. */
export default function GlobalError() {
  return (
    <html lang="vi" className={fontVariables}>
      <body>
        <title>Trang chưa tải được</title>
        {/* No router stands around this page to ask for the parts again: the browser asks for all of it. */}
        <PageError retry={() => window.location.reload()} />
      </body>
    </html>
  );
}
