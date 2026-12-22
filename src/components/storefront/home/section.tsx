import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { cn } from "@/lib/cn";

import type { ReactNode } from "react";

const focus =
  "focus-visible:ring-accent rounded-[var(--r-sm)] focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none";

/**
 * The picture a section opens on, as wide as the screen, with the section's heading standing in it. The camera comes
 * in on it as it is scrolled to (`SectionEntrances`: `data-enter="window"`, `data-camera`): no section under the
 * journey is words beside a still.
 */
export function SectionPlate({
  src,
  position = "50% 50%",
  tall = false,
  words = "foot",
  children,
}: {
  src: string;
  /** Which part of the picture stays when the band crops it. */
  position?: string;
  /** A scene of its own, not a section's head. */
  tall?: boolean;
  /** Which end of the left side the picture leaves to the words. */
  words?: "top" | "foot";
  children: ReactNode;
}) {
  return (
    <div
      data-enter="window"
      className={cn(
        "relative isolate overflow-hidden text-white",
        tall ? "h-[clamp(26rem,74svh,48rem)]" : "h-[clamp(17rem,42svh,27rem)]",
      )}
    >
      <div data-camera className="absolute inset-0 -z-20">
        <Image
          src={src}
          alt=""
          fill
          sizes="100vw"
          className="object-cover"
          style={{ objectPosition: position }}
        />
      </div>
      <div
        aria-hidden
        className={cn(
          "absolute inset-0 -z-10",
          words === "top"
            ? "bg-[radial-gradient(ellipse_62%_120%_at_14%_0%,rgb(10_10_9/0.84)_0%,rgb(10_10_9/0.6)_46%,transparent_100%),linear-gradient(0deg,rgb(10_10_9/0.4)_0%,transparent_30%)]"
            : "bg-[radial-gradient(ellipse_62%_120%_at_14%_100%,rgb(10_10_9/0.9)_0%,rgb(10_10_9/0.7)_46%,transparent_100%),linear-gradient(0deg,rgb(10_10_9/0.62)_0%,transparent_40%)]",
        )}
      />
      <div
        className={cn(
          "mx-auto flex h-full w-full max-w-[min(90rem,var(--page-w,85rem))] flex-col px-10",
          words === "top" ? "justify-start pt-14" : "justify-end pb-10",
        )}
      >
        {children}
      </div>
    </div>
  );
}

/** A reading section of the home page: the 12-column measure of the page, 160 px between two of them. */
export function LandingSection({
  id,
  labelledBy,
  className,
  plate,
  children,
}: {
  id?: string;
  labelledBy: string;
  className?: string;
  /** The picture the section opens on (`SectionPlate`); with one, no hairline and less air above the content. */
  plate?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={labelledBy}
      data-landing
      className={cn("bg-bg-surface text-ink-primary", className)}
    >
      {plate ?? (
        <div className="mx-auto w-full max-w-[min(90rem,var(--page-w,85rem))] px-10">
          {/* The line that fills as the section arrives; see `SectionEntrances`. */}
          <span
            data-enter="rule"
            aria-hidden
            className="bg-border-default block h-px origin-left"
          />
        </div>
      )}
      {children ? (
        <div
          className={cn(
            "mx-auto w-full max-w-[min(90rem,var(--page-w,85rem))] px-10",
            plate ? "pt-10 pb-16" : "py-20",
          )}
        >
          {children}
        </div>
      ) : null}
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
    <p
      data-enter="rise"
      className={cn("text-ink-secondary text-[1.0625rem] leading-7 text-pretty", className)}
    >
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
