"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";

import { cn } from "@/lib/cn";
import { useSignedIn } from "@/lib/auth/use-signed-in";

import { ARTWORK_ASPECT, BADGE_TEXT_MAX, DEMO_SWATCHES, drawCupArtwork } from "./cup-demo-artwork";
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

/**
 * The flat print band, shown when the cup on screen is a still (no 3D, or reduced motion): it still changes with the
 * typed name, so the visitor's try is not lost.
 */
export function FlatBand() {
  const { name, ink, mode } = useShopName();
  const sheet = useRef<HTMLCanvasElement>(null);
  const shown = mode !== "scene" && ink !== "";

  useEffect(() => {
    if (shown && sheet.current) drawCupArtwork(sheet.current, ink, name);
  }, [shown, ink, name]);

  if (!shown) return null;
  return (
    <figure className={cn(css.flat, "space-y-2")}>
      <canvas
        ref={sheet}
        width={900}
        height={Math.round(900 / ARTWORK_ASPECT)}
        role="img"
        aria-label="Dải in của ly trải phẳng, có tên quán ở hai mặt"
        className="block h-auto w-full"
      />
      <figcaption className={cn(css.soft, "text-sm")}>
        {mode === "stills"
          ? "Trình duyệt này chưa xem được 3D. Khuôn 2D bên cạnh vẫn đổi theo."
          : "Khuôn in 2D, đổi theo tên bạn gõ."}
      </figcaption>
    </figure>
  );
}
