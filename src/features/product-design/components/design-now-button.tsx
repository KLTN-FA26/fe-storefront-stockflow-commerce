"use client";

import { lazy, Suspense, useState, type ReactNode } from "react";

import { cta } from "@/components/storefront/cta";
import { cn } from "@/lib/cn";

// The dialog brings the design feature's data layer with it, and this button stands on every card of the catalogue:
// the code comes with the first button that is really on a page, not with every page that might show one.
const ChooseProjectDialog = lazy(() =>
  import("./choose-project-dialog").then((module) => ({ default: module.ChooseProjectDialog })),
);

/**
 * A button that asks for the project (`ChooseProjectDialog`) before a design starts on the variant. The button itself
 * waits for nothing: it is there, whole and focusable, from the first render. Only the dialog is still to come, and a
 * click made in that moment opens it when it is here.
 */
export function DesignNowButton({
  variantSlug,
  children,
  className,
  look = "solid",
  size = "row",
}: {
  variantSlug: string;
  children: ReactNode;
  className?: string | undefined;
  size?: "row" | "screen";
  /** `link`: quiet words, where every card of a list has one. */
  look?: "solid" | "outline" | "link";
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className={cn(
          look === "link"
            ? "text-note inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
            : cta({ size, look }),
          "cursor-pointer",
          className,
        )}
        onClick={() => setOpen(true)}
      >
        {children}
      </button>
      <Suspense fallback={null}>
        <ChooseProjectDialog variantSlug={variantSlug} open={open} onOpenChange={setOpen} />
      </Suspense>
    </>
  );
}
