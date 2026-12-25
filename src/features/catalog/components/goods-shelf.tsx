import { DeskSection } from "@/components/storefront/desk/desk-page";

import { GoodsList, type GoodsListProps } from "./goods-list";

import type { ReactNode } from "react";

/** Goods under one heading. */
export function GoodsShelf({
  id,
  title,
  aside,
  ...goods
}: {
  id: string;
  title: string;
  aside?: ReactNode;
} & Omit<GoodsListProps, "label">) {
  return (
    <DeskSection id={id} title={<span className="text-section">{title}</span>} aside={aside}>
      <GoodsList label={title} {...goods} />
    </DeskSection>
  );
}
