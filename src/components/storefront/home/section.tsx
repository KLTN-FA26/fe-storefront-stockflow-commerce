import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { cn } from "@/lib/cn";

import { serif } from "./type";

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
    <section id={id} aria-labelledby={labelledBy} className={cn("text-ink-primary", className)}>
      <div className="mx-auto w-full max-w-[min(90rem,var(--page-w,85rem))] px-10">
        <div className="py-20">{children}</div>
      </div>
    </section>
  );
}

export function SectionTitle({
  id,
  large = false,
  children,
}: {
  id: string;
  /** For the one or two sections that lead the page. */
  large?: boolean;
  children: ReactNode;
}) {
  return (
    <h2
      id={id}
      className={cn(
        serif.className,
        "font-medium text-balance [font-stretch:75%]",
        large ? "text-[3.75rem] leading-[1.15]" : "text-[2.75rem] leading-[1.2]",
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
