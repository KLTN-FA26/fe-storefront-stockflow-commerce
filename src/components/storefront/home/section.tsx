import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { cn } from "@/lib/cn";

import { serif } from "./type";

import type { ReactNode } from "react";

/**
 * A section after the journey: one whole window under the header, a stop of the scroll, on a ground of its own from
 * edge to edge (`className`). The grounds are the four colours of the season's print and stay the same in both themes,
 * as print does. What opens in a section may make it longer.
 */
export function LandingSection({
  id,
  labelledBy,
  className,
  children,
}: {
  id?: string;
  labelledBy: string;
  className: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      data-stop
      aria-labelledby={labelledBy}
      className={cn(
        "relative min-h-[calc(100svh-var(--header-h,0px))] scroll-mt-[var(--header-h,0px)] overflow-clip",
        className,
      )}
    >
      {children}
    </section>
  );
}

/** The page's column, a whole window tall. */
export const column =
  "relative mx-auto min-h-[calc(100svh-var(--header-h,0px))] w-full max-w-[var(--page-w,85rem)] px-10";

/** The ring of whatever takes the keyboard on a coloured ground: the colour of the words there. */
export const focusRing =
  "rounded-[var(--r-sm)] focus-visible:ring-2 focus-visible:ring-current focus-visible:ring-offset-0 focus-visible:outline-none";

export function SectionTitle({
  id,
  className,
  children,
}: {
  id: string;
  className?: string | undefined;
  children: ReactNode;
}) {
  return (
    <h2
      id={id}
      className={cn(
        serif.className,
        "text-[clamp(2.5rem,6.2svh,4.25rem)] leading-[1.18] font-medium text-balance [font-stretch:75%]",
        className,
      )}
    >
      {children}
    </h2>
  );
}

/** The one link a section ends with. */
export function SectionLink({
  href,
  children,
  className,
}: {
  href: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "group inline-flex items-center gap-2 text-[1.0625rem] font-semibold",
        focusRing,
        className,
      )}
    >
      <span className="underline decoration-1 underline-offset-[0.35em] group-hover:decoration-2">
        {children}
      </span>
      <ArrowRight className="size-4" aria-hidden="true" />
    </Link>
  );
}
