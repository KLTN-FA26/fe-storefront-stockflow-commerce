"use client";

import { ChevronDown } from "lucide-react";

import { onTone } from "@/constants/tones";
import { cn } from "@/lib/cn";

import { Unbroken, withUnits } from "../content/unbroken";
import { IntentLink } from "../intent-link";
import { useMenu } from "./use-menu";

import type { SitePage } from "@/constants/site-pages";
import type { CSSProperties } from "react";

/**
 * A header entry that opens a few pages ("Chính sách", "Hướng dẫn") like a printer's swatch book: under the header, one
 * leaf a page, each in the colour the page opens on, with what one comes for. They lie on the page with a shade of
 * their own: a ground under them would cut the page's title at an edge nobody sees. The button carries the current bar on
 * any of its pages, and the page itself is `aria-current` among the leaves.
 */
export function NavMenu({
  label,
  links,
  container,
  className,
  currentClassName,
  idleClassName,
}: {
  label: string;
  links: readonly SitePage[];
  /** The column the leaves line up on, the header's own. */
  container: string;
  className: string;
  currentClassName: string;
  idleClassName: string;
}) {
  const { open, pathname, close, entry, button, panel } = useMenu();
  const current = links.find((link) => link.href === pathname);

  return (
    <div className="contents" {...entry}>
      <button
        {...button}
        data-current={current ? "" : undefined}
        className={cn(
          className,
          "cursor-pointer gap-1",
          // Open is not where one is: the bar is kept for that, an open menu only darkens its word and turns its arrow.
          current ? currentClassName : open ? "text-ink-primary" : idleClassName,
        )}
      >
        {label}
        {/* The bar says it to the eye only: which page is open is otherwise told inside the closed menu. */}
        {current ? <span className="sr-only">, đang xem: {current.label}</span> : null}
        <ChevronDown
          aria-hidden="true"
          className={cn("size-4 transition-transform", open && "rotate-180")}
        />
      </button>
      <div {...panel} className="swatches absolute inset-x-0 top-full">
        <ul className={cn(container, "relative grid auto-cols-fr grid-flow-col")}>
          {links.map((link, index) => (
            <li key={link.href} className="grid" style={{ "--leaf": index } as CSSProperties}>
              <IntentLink
                href={link.href}
                aria-current={link.href === pathname ? "page" : undefined}
                data-passage=""
                onClick={close}
                {...onTone(link.tone)}
                className="swatch bg-bg-surface text-ink-primary flex flex-col px-5 pt-16 pb-4 focus-visible:-outline-offset-4"
              >
                <span className="text-sub font-semibold text-balance">
                  <Unbroken text={link.label} />
                </span>{" "}
                <span className="text-note mt-1 text-pretty">{withUnits(link.says)}</span>
              </IntentLink>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
