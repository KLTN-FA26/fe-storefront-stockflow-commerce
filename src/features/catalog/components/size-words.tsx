"use client";

import { RichTextView } from "@/components/shared";
import { formatNumber } from "@/lib/format";

import { kindName, type KindId, type SizeOf } from "../kinds";
import { useCatalogVariant } from "../queries";
import { attributeText } from "../selectors";
import { sizeName } from "./size-row";

import type { CatalogVariantCard } from "../types";

/** The attribute that says how many come in a carton (BE product dictionary). */
const PACKING = "QUY_CACH_DONG_GOI";

/** What a kind of goods is in one of its sizes: what it is made of, how it comes, how many are worth printing. */
export function SizeWords({
  kind,
  size,
  least,
}: {
  kind: KindId;
  size: SizeOf<CatalogVariantCard>;
  least: number | undefined;
}) {
  const { data } = useCatalogVariant(size.card.slug);
  const packing = data?.attributes?.find(({ code }) => code === PACKING);
  const packed = packing && attributeText(packing);
  return (
    <>
      <h2 className="heading-page text-chapter text-balance">
        {kindName(kind)} <span className="whitespace-nowrap">{sizeName(size)}</span>
      </h2>
      {/* Its room is kept while it is read, so the name stays where it is. */}
      <div aria-live="polite" className="mt-4 min-h-44">
        {data ? (
          <>
            <RichTextView
              html={data.descriptionHtml}
              className="text-read [&_p]:text-ink-primary max-w-[32em] text-pretty"
            />
            <dl className="text-support mt-5 grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-1">
              {packed ? (
                <>
                  <dt className="text-ink-secondary">Đóng thùng</dt>
                  <dd className="font-semibold">{packed}</dd>
                </>
              ) : null}
              {least ? (
                <>
                  <dt className="text-ink-secondary">Nên đặt từ</dt>
                  <dd className="font-semibold tabular-nums">{formatNumber(least)} cái</dd>
                </>
              ) : null}
            </dl>
          </>
        ) : null}
      </div>
    </>
  );
}
