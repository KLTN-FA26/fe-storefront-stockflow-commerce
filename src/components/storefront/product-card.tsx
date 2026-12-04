"use client";

import Image from "next/image";
import Link from "next/link";
import { PenTool } from "lucide-react";
import { createContext, useContext, type ReactNode } from "react";

import { Button } from "@/components/ui/button";

import { productShapeOf, realImage } from "@/lib/product-image";
import { isRemoteImage } from "@/lib/remote-image";

import { ProductIllustration } from "./product-illustration";

/**
 * The card's second button, by its key (a variant's slug): the page around the grid supplies it, so this shared card
 * knows nothing of what it does (the storefront: "Thiết kế ngay", which asks for a project first).
 */
export const CardActionContext = createContext<((key: string) => ReactNode) | null>(null);

export interface ProductCardProps {
  href: string;
  name: string;
  imageSrc?: string | undefined;
  imageAlt?: string | undefined;
  /** The variant's SKU, the code a customer quotes to Sale. */
  sku?: string | undefined;
  /** A short mark over the picture ("Thiết kế được"). */
  badge?: string | undefined;
  /** The key `CardActionContext` makes the card's second button from; without it, or a context, there is none. */
  actionKey?: string | undefined;
}

export function ProductCard({
  href,
  name,
  imageSrc,
  imageAlt,
  sku,
  badge,
  actionKey,
}: ProductCardProps) {
  const renderAction = useContext(CardActionContext);
  const action = actionKey && renderAction ? renderAction(actionKey) : null;
  // A placeholder service's grey box with the SKU on it counts as no image (sf-01).
  const src = realImage(imageSrc);
  return (
    // Only the picture and the name (the card's link) light the card up: hovering a button below is the button's own.
    <article className="bg-bg-surface border-border-default has-[[data-card-link]:hover]:border-border-strong flex h-full flex-col overflow-hidden rounded-[var(--r-lg)] border shadow-[var(--sh-sm)] transition-[border-color,box-shadow] duration-200 has-[[data-card-link]:hover]:shadow-[var(--sh-md)]">
      <Link
        href={href}
        data-card-link=""
        className="group focus-visible:ring-accent flex flex-1 flex-col focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset"
      >
        <div className="bg-bg-subtle relative aspect-square overflow-hidden">
          {src ? (
            <Image
              src={src}
              alt={imageAlt ?? name}
              fill
              unoptimized={isRemoteImage(src)}
              sizes="(min-width: 1280px) 25vw, (min-width: 1024px) 33vw, 50vw"
              className="object-contain p-6 transition-transform duration-300 group-hover:scale-105 sm:p-8"
            />
          ) : (
            <ProductIllustration shape={productShapeOf(name)} className="absolute inset-0" />
          )}
          {badge ? (
            <span className="bg-bg-surface/95 text-ink-secondary border-border-default absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[0.6875rem] font-medium shadow-[var(--sh-sm)]">
              <PenTool aria-hidden className="size-3" />
              {badge}
            </span>
          ) : null}
        </div>
        <div className="flex flex-1 flex-col gap-2 p-3">
          <h3 className="text-ink-primary group-hover:text-accent line-clamp-2 text-sm font-medium transition-colors">
            {name}
          </h3>
          {sku ? (
            <span className="text-ink-tertiary text-[0.6875rem] break-all">
              SKU: <span className="font-mono">{sku}</span>
            </span>
          ) : null}
        </div>
      </Link>
      <div className={action ? "grid grid-cols-2 gap-2 px-3 pb-3" : "px-3 pb-3"}>
        <Button
          asChild
          variant="outline"
          className="min-h-10 w-full rounded-[var(--r-md)] px-2 text-xs sm:text-sm"
        >
          <Link href={href}>Xem chi tiết</Link>
        </Button>
        {action}
      </div>
    </article>
  );
}
