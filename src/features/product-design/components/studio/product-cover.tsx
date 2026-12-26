"use client";

import { Loader2 } from "lucide-react";
import type { ReactNode } from "react";

import { productNoun } from "../../product-family";
import { useProductPicture } from "./product-picture";
import { useStudio } from "./studio-context";
import { StudioBodySkeleton } from "./studio-skeleton";

/**
 * The studio's body, covered while the product's 3D file is on its way: the body is there (the 3D view loads the file)
 * but cannot be reached until the cover goes.
 */
export function ProductCover({ children }: { children: ReactNode }) {
  const { waiting } = useProductPicture();
  const { template } = useStudio();
  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div inert={waiting} className="flex min-h-0 flex-1 flex-col">
        {children}
      </div>
      {waiting ? (
        <div className="bg-bg-base absolute inset-0 z-20 flex flex-col">
          <StudioBodySkeleton />
          <p
            role="status"
            className="bg-bg-surface text-ink-primary border-border-default absolute inset-0 m-auto flex h-fit w-fit items-center gap-2 rounded-[var(--r-lg)] border px-5 py-3 text-sm font-medium shadow-[var(--sh-md)]"
          >
            <Loader2 aria-hidden className="text-accent size-4 motion-safe:animate-spin" />
            Đang chuẩn bị {productNoun(template.model)} của bạn…
          </p>
        </div>
      ) : null}
    </div>
  );
}
