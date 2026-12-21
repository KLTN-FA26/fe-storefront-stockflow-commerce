"use client";

import Link from "next/link";

import { cn } from "@/lib/cn";
import { useSignedIn } from "@/lib/auth/use-signed-in";

import { BADGE_TEXT_MAX, DEMO_SWATCHES } from "./cup-demo-artwork";
import { useShopName } from "./shop-name";
import { quoteTarget } from "./stage/quote-target";
import css from "./story.module.css";

/** The shop's name and the print colour, typed and picked on the opening screen; the cup redraws at once. */
export function ShopNameField() {
  const { name, setName, swatch, setSwatch } = useShopName();
  return (
    <div className="flex flex-wrap items-end gap-x-5 gap-y-3">
      <div className="min-w-0 flex-1 space-y-2">
        <label htmlFor="landing-shop-name" className="block text-sm font-medium">
          Gõ tên quán để xem thử trên ly
        </label>
        <input
          id="landing-shop-name"
          value={name}
          maxLength={BADGE_TEXT_MAX}
          placeholder="Ví dụ: Hạt Nâu"
          autoComplete="off"
          onChange={(event) => setName(event.target.value)}
          className={cn(
            css.field,
            css.focus,
            "block h-12 w-full rounded-[var(--r-md)] px-4 text-base",
          )}
        />
      </div>
      <fieldset>
        <legend className="sr-only">Màu in</legend>
        <div className="flex gap-1">
          {DEMO_SWATCHES.map((item, index) => (
            <button
              key={item.token}
              type="button"
              aria-label={`Màu in: ${item.name}`}
              aria-pressed={index === swatch}
              onClick={() => setSwatch(index)}
              className={cn(
                css.swatch,
                css.focus,
                "flex size-12 items-center justify-center rounded-full",
              )}
            >
              <span
                className="size-7 rounded-full"
                style={{ backgroundColor: `var(${item.token})` }}
              />
            </button>
          ))}
        </div>
      </fieldset>
    </div>
  );
}

/**
 * "Yêu cầu báo giá": the label never changes; the target is the account request until the browser knows the visitor
 * is a signed-in customer.
 */
export function QuoteLink({ className, children }: { className?: string; children: string }) {
  const signedIn = useSignedIn();
  return (
    <Link href={quoteTarget(signedIn)} className={className}>
      {children}
    </Link>
  );
}
