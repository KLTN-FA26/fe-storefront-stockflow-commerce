import Link from "next/link";

import { cn } from "@/lib/cn";

import type { ReactNode } from "react";

const LINK = /\[([^\]]+)\]\(([^)\s]+)\)/g;

export type RichPart = string | { label: string; href: string };

/** Splits `text` into plain runs and `[label](href)` links. Anything else, brackets included, stays text. */
export function parseRich(text: string): RichPart[] {
  const parts: RichPart[] = [];
  let last = 0;
  for (const match of text.matchAll(LINK)) {
    const [whole, label, href] = match;
    const at = match.index;
    if (at > last) parts.push(text.slice(last, at));
    parts.push({ label: label ?? "", href: href ?? "" });
    last = at + whole.length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

export const contentLink = cn(
  "text-accent underline decoration-1 underline-offset-[0.2em] hover:decoration-2",
  "focus-visible:ring-accent rounded-[var(--r-sm)] focus-visible:ring-2 focus-visible:outline-none",
);

/** A link of the content pages: in-site paths through next/link, the rest as plain anchors. */
export function ContentLink({ href, children }: { href: string; children: ReactNode }) {
  if (href.startsWith("/")) {
    return (
      <Link href={href} className={contentLink}>
        {children}
      </Link>
    );
  }
  return (
    <a href={href} className={contentLink}>
      {children}
    </a>
  );
}

export function RichText({ text }: { text: string }) {
  return (
    <>
      {parseRich(text).map((part, index) =>
        typeof part === "string" ? (
          part
        ) : (
          <ContentLink key={`${part.href}-${index}`} href={part.href}>
            {part.label}
          </ContentLink>
        ),
      )}
    </>
  );
}
