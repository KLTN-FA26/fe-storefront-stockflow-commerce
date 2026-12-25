import { cn } from "@/lib/cn";

import { IntentLink } from "../intent-link";
import { Unbroken, withUnits } from "./unbroken";

import type { ReactNode } from "react";

const LINK = /\[([^\]]+)\]\(([^)\s]+)\)/g;

type RichPart = string | { label: string; href: string };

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

const contentLink = cn(
  "m-link underline decoration-1 underline-offset-[0.2em]",
  " rounded-[var(--r-sm)]",
);

/** A link of the content pages: in-site paths through next/link, the rest as plain anchors. */
export function ContentLink({
  href,
  children,
  plain = false,
}: {
  href: string;
  children: ReactNode;
  /** On a coloured ground: the text's own colour, since the link blue cannot be read there. */
  plain?: boolean;
}) {
  const className = cn(contentLink, !plain && "text-accent");
  if (href.startsWith("/")) {
    return (
      <IntentLink href={href} className={className}>
        {children}
      </IntentLink>
    );
  }
  return (
    <a href={href} className={className}>
      {children}
    </a>
  );
}

export function RichText({ text }: { text: string }) {
  return (
    <>
      {parseRich(text).map((part, index) =>
        typeof part === "string" ? (
          <Unbroken key={index} text={withUnits(part)} />
        ) : (
          <ContentLink key={`${part.href}-${index}`} href={part.href}>
            {/* A page's name breaks as badly as a word does; a longer one has to be let. */}
            {part.label.length <= 24 ? part.label.replaceAll(" ", "\u00a0") : part.label}
          </ContentLink>
        ),
      )}
    </>
  );
}
