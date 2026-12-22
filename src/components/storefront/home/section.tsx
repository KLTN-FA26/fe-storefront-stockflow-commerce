import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { cn } from "@/lib/cn";

import { serif } from "./type";

import type { ReactNode } from "react";

const focus =
  "focus-visible:ring-accent rounded-[var(--r-sm)] focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none";

/**
 * A reading section of the home page, on the page's 12 columns: one whole window under the header, and a stop of the
 * scroll. What opens in it may make it longer.
 */
export function LandingSection({
  id,
  labelledBy,
  className,
  children,
}: {
  id?: string;
  labelledBy: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      data-stop
      aria-labelledby={labelledBy}
      className={cn(
        "text-ink-primary flex min-h-[calc(100svh-var(--header-h,0px))] scroll-mt-[var(--header-h,0px)] flex-col",
        className,
      )}
    >
      <div className="mx-auto flex w-full max-w-[var(--page-w,85rem)] grow px-10">
        <div className="my-auto w-full py-7">{children}</div>
      </div>
    </section>
  );
}

export function SectionTitle({ id, children }: { id: string; children: ReactNode }) {
  return (
    <h2
      id={id}
      className={cn(
        serif.className,
        "text-[2.75rem] leading-[1.2] font-medium text-balance [font-stretch:75%]",
      )}
    >
      {children}
    </h2>
  );
}

export function SectionLead({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={cn("text-ink-secondary text-[1.0625rem] leading-7 text-pretty", className)}>
      {children}
    </p>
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
        "text-accent group inline-flex items-center gap-2 text-[1.0625rem] font-semibold",
        focus,
        className,
      )}
    >
      <span className="underline-offset-4 group-hover:underline">{children}</span>
      <ArrowRight className="size-4" aria-hidden="true" />
    </Link>
  );
}
