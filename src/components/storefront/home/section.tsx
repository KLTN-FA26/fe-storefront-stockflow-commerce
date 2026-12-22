import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { cn } from "@/lib/cn";

import type { ReactNode } from "react";

const focus =
  "focus-visible:ring-accent rounded-[var(--r-sm)] focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none";

/** A reading section of the home page: the 12-column measure of the page, 160 px between two of them. */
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
      aria-labelledby={labelledBy}
      data-landing
      className={cn("bg-bg-surface text-ink-primary", className)}
    >
      <div className="mx-auto w-full max-w-[85rem] px-10">
        {/* The line that fills as the section arrives; see `SectionEntrances`. */}
        <span data-enter="rule" aria-hidden className="bg-border-default block h-px origin-left" />
      </div>
      <div className="mx-auto w-full max-w-[85rem] px-10 py-20">{children}</div>
    </section>
  );
}

export function SectionTitle({ id, children }: { id: string; children: ReactNode }) {
  return (
    <h2
      id={id}
      data-enter="title"
      className="font-display text-[2.75rem] leading-[3.375rem] font-bold tracking-normal text-balance"
    >
      {children}
    </h2>
  );
}

export function SectionLead({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p data-enter="rise" className={cn("text-ink-secondary text-[1.0625rem] leading-7", className)}>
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
      data-enter="rise"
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
