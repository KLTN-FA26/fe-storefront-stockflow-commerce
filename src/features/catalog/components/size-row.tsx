"use client";

import Image from "next/image";
import { useState, type CSSProperties } from "react";

import { goodsLook } from "@/components/storefront/desk/goods";
import { GoodsPicture } from "@/components/storefront/desk/goods-picture";
import { goodsPhoto, isCutOut } from "@/lib/catalog/goods-photo";
import { goodsShare, sizeSaid } from "@/lib/catalog/goods-words";
import { cn } from "@/lib/cn";
import { isRemoteImage } from "@/lib/remote-image";

import css from "./size-stage.module.css";

import type { SizeOf } from "../kinds";
import type { CatalogVariantCard } from "../types";

type Size = SizeOf<CatalogVariantCard>;

/** Of the height of every picture: the room beside a thing on its cut-out, where another one's may reach in. */
const BESIDE = 0.1;
/** The width of a card with a photograph that has a ground of its own. */
const CARD = 0.62;

/** The bare thing of the kind, for a size without a photograph: its height and its width for the height of a picture. */
function bareOf({ card, size }: Size) {
  const { wide } = goodsLook(card.sku, card.title);
  const tall = goodsShare(size, 0.72, 1) * Math.min(0.8, 0.72 / wide);
  // As wide as `GoodsPicture` needs its field to be to draw the thing that tall.
  return { tall, share: (tall * wide) / 0.84 };
}

/** What a size is called under its thing: "12 oz", "500 ml đáy bầu"; its code where its name says neither. */
export const sizeName = ({ card, size, make }: Size): string =>
  [size && sizeSaid(size), make].filter(Boolean).join(" ") || card.sku;

/**
 * The sizes of one kind of goods, side by side on one floor. The photographs of a product are all taken at one scale and
 * drawn at one height here, so the goods stand beside each other as large as they are. A size is a button: it is picked,
 * and what is said and done beside it is of that one.
 */
export function SizeRow({
  sizes,
  picked,
  onPick,
  onNear,
}: {
  sizes: readonly Size[];
  /** The slug of the one picked. */
  picked: string | undefined;
  onPick: (slug: string) => void;
  /** The pointer or the focus has come to one that is not picked. */
  onNear: (slug: string) => void;
}) {
  /** The width of each cut-out for its height once it has come; null for one that could not. */
  const [come, setCome] = useState<Readonly<Record<string, number | null>>>({});
  const places = sizes.map((size) => {
    const photo = goodsPhoto(size.card.primaryImageUrl);
    const cutOut = photo !== undefined && isCutOut(photo);
    const width = cutOut ? come[photo] : undefined;
    if (cutOut && width !== null)
      return { size, photo, cutOut, share: (width ?? CARD) - BESIDE, waits: width === undefined };
    if (photo && !cutOut) return { size, photo, cutOut, share: CARD, waits: false };
    const { tall, share } = bareOf(size);
    return { size, tall, share, waits: false };
  });
  const sum = places.reduce((all, { share }) => all + share, 0);
  return (
    <div className={css.goods} style={{ "--sum": sum.toFixed(3) } as CSSProperties}>
      <div
        role="group"
        aria-label="Kích thước"
        // Until the last cut-out has come it is not known how wide they are together: they come at once, not one by one.
        data-ready={places.some(({ waits }) => waits) ? undefined : ""}
        className={cn(css.row, "not-data-ready:opacity-0")}
      >
        {places.map(({ size, photo, cutOut, tall, share }, index) => {
          const { slug, sku, title } = size.card;
          return (
            <button
              key={slug}
              type="button"
              aria-pressed={slug === picked}
              className={cn(css.place, "group cursor-pointer rounded-[var(--r-sm)]")}
              style={{ "--share": share.toFixed(3), "--nth": index } as CSSProperties}
              onClick={() => onPick(slug)}
              onPointerEnter={() => onNear(slug)}
              onFocus={() => onNear(slug)}
            >
              <span className={cn(css.thing, !cutOut && "w-full")}>
                {photo && cutOut ? (
                  <Image
                    src={photo}
                    alt=""
                    width={600}
                    height={800}
                    unoptimized={isRemoteImage(photo)}
                    loading="eager"
                    onLoad={({ currentTarget: { naturalWidth, naturalHeight } }) =>
                      setCome((now) => ({
                        ...now,
                        [photo]: naturalHeight ? naturalWidth / naturalHeight : null,
                      }))
                    }
                    onError={() => setCome((now) => ({ ...now, [photo]: null }))}
                  />
                ) : photo ? (
                  <span className={cn(css.card, "bg-stock-white rounded-[var(--r-md)]")}>
                    <Image
                      src={photo}
                      alt=""
                      fill
                      unoptimized={isRemoteImage(photo)}
                      sizes="24vw"
                      className="object-contain p-2"
                    />
                  </span>
                ) : (
                  <GoodsPicture
                    said={[sku, title]}
                    sizes="24vw"
                    tall={tall ?? 0.7}
                    rise={0.1}
                    eager
                    className="h-full w-full overflow-visible bg-transparent"
                  />
                )}
              </span>
              <span
                data-words="paper"
                className={cn(
                  css.label,
                  "text-stock-paper text-sub rounded-[var(--r-sm)] px-3 py-1 leading-tight font-semibold whitespace-nowrap tabular-nums transition-colors first-letter:uppercase",
                  "group-aria-pressed:bg-stock-paper group-aria-pressed:text-stock-ink",
                )}
              >
                {size.size ? sizeSaid(size.size) : size.card.sku}
                {size.make && size.size ? (
                  <span className="text-note block text-center font-normal">{size.make}</span>
                ) : null}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** The bare thing of a kind nothing is on sale of yet, on the same floor. */
export function BareGoods({ name }: { name: string }) {
  return (
    <div className={css.goods} style={{ "--sum": 1 } as CSSProperties}>
      <div className={css.row} data-ready="">
        <span className={css.place} style={{ "--share": 1, "--nth": 0 } as CSSProperties}>
          <span className={cn(css.thing, "w-full")}>
            <GoodsPicture
              said={[name]}
              sizes="40vw"
              tall={0.8}
              rise={0.1}
              eager
              className="h-full w-full overflow-visible bg-transparent"
            />
          </span>
        </span>
      </div>
    </div>
  );
}
