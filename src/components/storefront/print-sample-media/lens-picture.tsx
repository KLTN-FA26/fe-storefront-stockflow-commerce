import { PRINT_SAMPLE_LABELS as L } from "@/constants/print-samples";
import { cn } from "@/lib/cn";

import css from "./lens.module.css";

import type { Lens } from "./use-lens";
import type { ReactNode } from "react";

/** A picture under the glass: a click looks closer at that spot, another one steps back. It fills what it stands in. */
export function LensPicture({
  label,
  lens,
  inset,
  children,
}: {
  /** What the picture shows. */
  label: string;
  lens: Lens;
  /** Room kept free round the picture. */
  inset?: string | undefined;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={L.gallery.zoomOf(label)}
      aria-pressed={lens.level > 0}
      className={css.glass}
      onClick={lens.onClick}
      onPointerMove={lens.onPointerMove}
    >
      <span className={cn(css.lens, inset)}>{children}</span>
    </button>
  );
}
