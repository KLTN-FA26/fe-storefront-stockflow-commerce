import { cn } from "@/lib/cn";

import { CustomerChatFab } from "./shell/customer-parts";
import { FirstPaint } from "./shell/first-paint";
import { headerColumn } from "./shell/header-style";
import { Passage } from "./shell/passage";
import { SiteFooter } from "./shell/site-footer";
import { SiteHeader } from "./shell/site-header";

import type { Tone } from "@/constants/tones";
import type { ReactNode } from "react";

interface StorefrontShellProps {
  children: ReactNode;
  /** False for a full-height screen (one chat conversation): no footer below it. */
  footer?: boolean;
  /** The colour this page opens on, where its address does not say it (constants/site-pages.ts). */
  tone?: Tone;
}

export function StorefrontShell({ children, footer = true, tone }: StorefrontShellProps) {
  return (
    <div className="bg-bg-base text-ink-primary flex min-h-screen flex-col">
      <FirstPaint />
      {/* First stop of the keyboard, seen only when it is reached. */}
      <div className={cn(headerColumn, "fixed inset-x-0 top-2 z-50 h-0")}>
        <a
          href="#noi-dung-chinh"
          className="bg-stock-ink text-stock-paper sr-only items-center rounded-[var(--r-sm)] font-semibold focus:not-sr-only focus:inline-flex focus:h-12 focus:px-5"
        >
          Tới nội dung chính
        </a>
      </div>
      <SiteHeader tone={tone} />
      <main id="noi-dung-chinh" className="flex-1 scroll-mt-[var(--header-h)]">
        {children}
      </main>
      {footer ? <SiteFooter /> : null}
      <CustomerChatFab spaceClassName={footer ? "bg-stock-ink" : "bg-bg-surface"} />
      <Passage />
    </div>
  );
}
