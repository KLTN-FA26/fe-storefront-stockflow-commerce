"use client";

import { useState } from "react";

import { RichTextView } from "@/components/shared";
import { DeskSection } from "@/components/storefront/desk/desk-page";
import { Facts } from "@/components/storefront/desk/paper";
import { Button } from "@/components/ui/button";

import type { ProductFact } from "../selectors";

/** Facts shown before "Xem thêm": the rest is folded, as on most shop pages. */
const FACTS_FOLDED = 6;
const FACTS_TITLE = "Thông số sản phẩm";

/** What is said of the variant: its description to read, then the facts its name leaves out, each under its own name. */
export function ProductWords({
  html,
  facts,
}: {
  /** Null when there is none, or it stands on the cover. */
  html: string | null | undefined;
  facts: readonly ProductFact[];
}) {
  const [expanded, setExpanded] = useState(false);
  const shown = expanded ? facts : facts.slice(0, FACTS_FOLDED);
  return (
    <DeskSection id="product-words-title" title={html ? "Mô tả" : FACTS_TITLE}>
      {html ? (
        <RichTextView
          html={html}
          className="text-read [&_:is(p,li)]:text-ink-primary max-w-[36em] text-pretty"
        />
      ) : null}
      {shown.length > 0 ? (
        <Facts
          label={FACTS_TITLE}
          size="md"
          className={html ? "mt-7" : ""}
          facts={shown.map(({ label, value }) => ({ name: label, value }))}
        />
      ) : null}
      {facts.length > FACTS_FOLDED ? (
        <Button
          type="button"
          variant="link"
          aria-expanded={expanded}
          onClick={() => setExpanded((open) => !open)}
        >
          {expanded ? "Thu gọn" : "Xem thêm"}
        </Button>
      ) : null}
    </DeskSection>
  );
}
