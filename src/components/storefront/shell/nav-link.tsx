"use client";

import type { ComponentProps } from "react";

import { deskPlaceAt } from "@/constants/desk-pages";
import { usePagePath } from "@/hooks/use-page-path";
import { cn } from "@/lib/cn";

import { IntentLink } from "../intent-link";

/**
 * Whether `href` is the page the customer is on: the exact path, or a page below it (`/design` covers
 * `/design/projects`, unless a more specific link of the same nav owns it, which `isCurrentLink` decides).
 */
export function isCurrentPath(pathname: string | null, href: string): boolean {
  if (!pathname || href === "/" || href.includes("#")) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** The most specific link of a nav that matches the current page, so a parent does not light up with its child. */
export function currentHref(pathname: string | null, hrefs: readonly string[]): string | null {
  const matches = hrefs.filter((href) => isCurrentPath(pathname, href));
  return matches.sort((a, b) => b.length - a.length)[0] ?? null;
}

type NavLinkProps = Omit<ComponentProps<typeof IntentLink>, "href" | "className"> & {
  href: string;
  /** Every href of the same nav, to pick the most specific current one. */
  siblings: readonly string[];
  /** The entry a page of another address belongs to (a quote lies among the orders). */
  place?: string | null | undefined;
  className: string;
  currentClassName: string;
  idleClassName: string;
};

/**
 * A nav link that says where the customer is (WCAG 2.4.8 / H1): the current style on the one entry the page belongs to,
 * `aria-current="page"` on its own link and `"true"` on the place it is found in.
 */
export function NavLink({
  href,
  siblings,
  place: given,
  className,
  currentClassName,
  idleClassName,
  ...rest
}: NavLinkProps) {
  const pathname = usePagePath();
  const place = given ?? deskPlaceAt(pathname);
  const own = currentHref(pathname, siblings);
  const current = own === href ? "page" : own === null && place === href ? "true" : undefined;
  return (
    <IntentLink
      href={href}
      aria-current={current}
      className={cn(className, current ? currentClassName : idleClassName)}
      {...rest}
    />
  );
}
