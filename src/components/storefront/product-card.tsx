"use client";

import Image from "next/image";
import Link from "next/link";
import { useContext, type ReactNode } from "react";

import { onTone } from "@/constants/tones";
import { goodsPhoto, isCutOut } from "@/lib/catalog/goods-photo";
import { goodsShare } from "@/lib/catalog/goods-words";
import { cn } from "@/lib/cn";
import { isRemoteImage } from "@/lib/remote-image";

import { CardActionContext } from "./card-action-context";
import { goodsLook } from "./desk/goods";
import { GoodsPicture } from "./desk/goods-picture";

interface ProductPaneProps {
  /** What the goods are called, their code included: their kind, its ground and its picture are read from it. */
  said: readonly (string | null | undefined)[];
  /** The size they stand by among the others ("8oz"). */
  size?: string | null | undefined;
  /** The product's own picture as the catalogue sends it. */
  imageSrc?: string | null | undefined;
  sizes: string;
  /** Its height and its corners. */
  className: string;
  /** What is written on it. */
  children?: ReactNode;
}

/** Goods to choose from: the thing on the ground of its kind, as tall as its size makes it among the others. */
export function ProductPane({
  said,
  size = null,
  imageSrc,
  sizes,
  className,
  children,
}: ProductPaneProps) {
  const photo = goodsPhoto(imageSrc);
  const cutOut = photo !== undefined && isCutOut(photo);
  const { style, ...tone } = onTone(photo && !cutOut ? "white" : goodsLook(...said).tone);
  return (
    <span
      {...tone}
      style={style}
      className={cn(
        "text-ink-primary bg-bg-surface @container relative block overflow-hidden",
        className,
      )}
    >
      {photo ? (
        <Image
          src={photo}
          alt=""
          fill
          unoptimized={isRemoteImage(photo)}
          sizes={sizes}
          className={cn("object-contain", cutOut && "object-bottom")}
        />
      ) : (
        <GoodsPicture
          said={said}
          sizes={sizes}
          tall={goodsShare(size)}
          rise={0.08}
          className="h-full"
        />
      )}
      {children}
    </span>
  );
}

export interface ProductCardProps {
  href: string;
  name: string;
  /** What tells it from the others of its name: the variant's own words. */
  note?: string | null | undefined;
  size?: string | null | undefined;
  /** The code, in small print, and only where two cards would read the same without it. */
  sku?: string | undefined;
  said: ProductPaneProps["said"];
  imageSrc?: string | null | undefined;
  /** The key `CardActionContext` makes the card's action from; without it, or a context, the card asks for a quote. */
  actionKey?: string | undefined;
  /** Where the customer asks us about it. */
  askHref: string;
  /** Alone in its list: across the whole row, its words beside it. */
  wide?: boolean;
}

/** One of the goods we print on: the thing itself, large, its name, and the one thing to do with it from here. */
export function ProductCard({
  href,
  name,
  note,
  size,
  sku,
  said,
  imageSrc,
  actionKey,
  askHref,
  wide = false,
}: ProductCardProps) {
  const renderAction = useContext(CardActionContext);
  const action = actionKey && renderAction ? renderAction(actionKey) : null;
  const title = [name, size, note].filter(Boolean).join(" ");
  const heading = [name, note].filter(Boolean).join(", ");
  return (
    <article
      className={cn(
        "flex h-full flex-col",
        wide &&
          "lg:grid lg:grid-cols-[minmax(0,1.62fr)_minmax(0,1fr)] lg:grid-rows-2 lg:gap-x-12 lg:gap-y-1",
      )}
    >
      <Link
        href={href}
        className={cn(
          "block rounded-[var(--r-md)]",
          wide &&
            "lg:col-span-2 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:grid lg:grid-cols-subgrid lg:grid-rows-subgrid",
        )}
      >
        <ProductPane
          said={said}
          size={size}
          imageSrc={imageSrc}
          sizes="(min-width: 64rem) 34vw, 50vw"
          className={cn("h-56 rounded-[var(--r-md)] lg:h-72 2xl:h-88", wide && "lg:row-span-2")}
        >
          {size ? (
            // Smaller where four stand in a row: a wide cup reaches under it there.
            <span className="text-sub @md:text-section absolute top-3 left-4 leading-tight font-semibold tabular-nums lg:top-4 lg:left-5">
              {size}
            </span>
          ) : null}
        </ProductPane>
        <div className={cn(wide && "lg:self-end")}>
          <h3 className={cn("mt-4 font-semibold text-pretty", wide ? "text-section" : "text-sub")}>
            {heading}
          </h3>
          {sku ? <p className="text-note text-ink-secondary">Mã hàng {sku}</p> : null}
        </div>
      </Link>
      {/* A group by the goods' name: "Thiết kế ngay" reads the same on every card. Its page has every way on. */}
      <div
        role="group"
        aria-label={title}
        className={cn(
          "mt-auto pt-1",
          wide && "lg:relative lg:col-start-2 lg:row-start-2 lg:mt-0 lg:self-start",
        )}
      >
        {action ?? (
          <Link
            href={askHref}
            aria-label={`Hỏi báo giá ${title}`}
            className="text-note inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
          >
            Hỏi báo giá
          </Link>
        )}
      </div>
    </article>
  );
}
