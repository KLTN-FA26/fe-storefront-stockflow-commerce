"use client";

import { usePagePath } from "@/hooks/use-page-path";

import { IntentLink } from "../intent-link";

import type { NavLink } from "./nav-config";

/** An entry of the footer, the one list that holds every page: the open one keeps its line. */
export function FooterLink({ href, label }: NavLink) {
  return (
    <IntentLink
      href={href}
      aria-current={usePagePath() === href ? "page" : undefined}
      className="text-ink-secondary hover:text-ink-primary aria-[current=page]:text-ink-primary inline-flex min-h-8 items-center rounded-[var(--r-sm)] transition-colors"
    >
      <span className="m-underline">{label}</span>
    </IntentLink>
  );
}
