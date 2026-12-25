import { deskColumn } from "@/components/storefront/desk/desk-page";
import { onTone, type Tone } from "@/constants/tones";
import { cn } from "@/lib/cn";

import css from "./size-stage.module.css";

import type { ReactNode } from "react";

/**
 * The window of the catalogue: goods on the ground of their kind and on the floor of the public products page. It stays
 * the same element whatever stands in it, so another kind changes its colour and moves nothing.
 */
export function CatalogStage({
  tone,
  tabs,
  busy = false,
  low = false,
  children,
}: {
  tone: Tone;
  tabs?: ReactNode;
  busy?: boolean;
  /** No taller than its tabs: what is shown is a list under it, with nothing to stand on a floor. */
  low?: boolean;
  children?: ReactNode;
}) {
  return (
    <div
      {...onTone(tone)}
      aria-busy={busy}
      className={cn(
        "bg-bg-surface text-ink-primary relative overflow-clip",
        css.stage,
        !low && "page-screen",
      )}
    >
      {/* The header asks for the colour of a screen when the screen comes, not when it changes: this one comes with it. */}
      <i
        key={tone}
        aria-hidden="true"
        data-head={tone}
        className="pointer-events-none absolute inset-0"
      />
      {low ? null : <span aria-hidden="true" className={cn("bg-ground-moss-low", css.floor)} />}
      <div
        className={cn(
          deskColumn,
          "relative flex min-h-18 flex-wrap items-center gap-x-12 gap-y-1 pt-3",
        )}
      >
        <h1 className="text-sub font-semibold">Danh mục đặt in</h1>
        {tabs}
      </div>
      {low ? null : <div className={cn(deskColumn, "relative", css.view)}>{children}</div>}
    </div>
  );
}
