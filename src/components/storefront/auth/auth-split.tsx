import { BRAND } from "@/constants";
import { onTone } from "@/constants/tones";
import { cn } from "@/lib/cn";

import { PageInk } from "../home/page-ink";
import { IntentLink } from "../intent-link";
import light from "./light.module.css";
import { paperForm } from "./paper-form";
import { PrintSheet } from "./print-sheet";
import { inkHalf, onInk, onPaper, paperHalf, splitGrid } from "./split";
import { TriedLight, TriedName } from "./tried-lettering";

import type { ReactNode } from "react";

/**
 * The sign-in, activation and password pages: one sheet of paper with the visitor's own print on its left half, and the
 * form on what is left bare. While a password is typed the light over the hills goes down behind them, and it comes up
 * again for one that is shown. They stand outside the shop's header and footer; the wordmark keeps the header's place.
 */
export function AuthSplit({ children }: { children: ReactNode }) {
  return (
    <PageInk of="signIn">
      <main
        data-fluid=""
        data-ground="coffee"
        className={cn(
          splitGrid,
          "bg-bg-surface text-ink-primary min-h-dvh",
          // The bare foot of the print and the paper beside it are one sheet; printed matter stays light in the dark theme.
          "[--sheet:var(--bg-surface)] dark:[--sheet:var(--stock-paper)]",
        )}
      >
        <div
          {...onTone("tried")}
          className={cn(
            inkHalf,
            "bg-bg-surface text-ink-primary relative overflow-clip lg:min-h-[42rem]",
          )}
        >
          <div className="hidden lg:block">
            {/* Under the sheet: it goes down behind the hills (light.module.css). */}
            <TriedLight
              className={cn(
                light.light,
                "absolute top-[10%] right-[calc(15*var(--u))] h-[22%] translate-x-1/2",
              )}
            />
            <PrintSheet />
          </div>
          <div className={cn(onInk, "relative flex flex-col items-start")}>
            <IntentLink
              href="/"
              aria-label={`${BRAND.shortName} – Trang chủ`}
              className="mt-2.5 inline-flex h-11 items-center text-[1.375rem] font-semibold tracking-tight"
            >
              {BRAND.shortName}
            </IntentLink>
            <p className="heading-page text-page-title mt-[5svh] hidden lg:block">
              Tài khoản
              <br />
              khách hàng
            </p>
            <p className="text-lead mt-4 hidden max-w-[calc(30*var(--u))] text-balance lg:block">
              Nhân viên kinh doanh mở tài khoản cho Quý khách.
            </p>
            <TriedName className="mt-auto mb-[4.5svh] hidden leading-tight text-(--tried-ink) lg:block" />
          </div>
        </div>

        <div className={paperHalf}>
          <div
            className={cn(
              onPaper,
              "flex flex-col justify-center py-12 lg:min-h-dvh lg:py-6",
              paperForm,
            )}
          >
            {children}
          </div>
        </div>
      </main>
    </PageInk>
  );
}
