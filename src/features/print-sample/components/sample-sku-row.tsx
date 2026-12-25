import { GoodsPicture } from "@/components/storefront/desk/goods-picture";
import { cn } from "@/lib/cn";

import type { ReactNode } from "react";

interface SampleSkuRowProps {
  id: string;
  name: string;
  /** What it is, by its code: the ground and the bare goods while there is no picture. */
  sku: string | null | undefined;
  /** The code shown beside the name: only where another of the round has the same name. */
  code: string | null;
  design: string | undefined;
  /** Its photos are the ones on the stage. */
  onStage: boolean;
  state: ReactNode;
  onShow: () => void;
  children?: ReactNode;
}

/** One of several goods on the slip. Pressing it brings its print to the stage, and what there is to answer under it. */
export function SampleSkuRow({
  id,
  name,
  sku,
  code,
  design,
  onStage,
  state,
  onShow,
  children,
}: SampleSkuRowProps) {
  return (
    <section aria-label={name} className="border-border-default border-t py-4">
      <button
        type="button"
        id={id}
        aria-expanded={onStage}
        className="group grid w-full cursor-pointer grid-cols-[4rem_minmax(0,1fr)] items-center gap-x-4 text-left"
        onClick={onShow}
      >
        {/* The ring is the slip's own ink, which the ground of the goods would turn into its words' colour. */}
        <span
          className={cn(
            "rounded-[var(--r-sm)] outline-offset-2",
            onStage && "outline-ink-primary outline-2",
          )}
        >
          <GoodsPicture
            said={[name, sku]}
            src={design}
            sizes="64px"
            className="h-16 rounded-[var(--r-sm)]"
          />
        </span>
        <span className="min-w-0">
          <span className="text-support block font-semibold break-words underline-offset-4 group-hover:underline">
            {name}
          </span>
          {code ? <span className="text-note text-ink-secondary block">{code}</span> : null}
          {state ? (
            <span className="text-note text-ink-secondary flex items-start gap-1.5">{state}</span>
          ) : null}
        </span>
      </button>
      {onStage && children ? <div className="mt-4">{children}</div> : null}
    </section>
  );
}
