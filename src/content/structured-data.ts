import { parseRich } from "@/components/storefront/content/rich-text";

import type { FaqPageContent } from "./types";

/** The text of a `[label](href)` string, links reduced to their labels. */
export const plainText = (text: string) =>
  parseRich(text)
    .map((part) => (typeof part === "string" ? part : part.label))
    .join("");

/** schema.org FAQPage of the FAQ page (SO-DO-TRANG.md §6), from the same answers the page shows. */
export function faqStructuredData(content: FaqPageContent) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: content.groups.flatMap((group) =>
      group.items.map((item) => ({
        "@type": "Question",
        name: item.q,
        acceptedAnswer: {
          "@type": "Answer",
          text: plainText([item.point, item.a].filter(Boolean).join(" ")),
        },
      })),
    ),
  };
}
