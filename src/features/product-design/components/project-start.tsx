"use client";

import Link from "next/link";
import { useEffect, useEffectEvent } from "react";

import { STORE_ROUTES } from "@/constants";
import { DeskSection } from "@/components/storefront/desk/desk-page";
import { Notice } from "@/components/storefront/desk/notice";
import { ProductPane } from "@/components/storefront/product-card";
import { Button } from "@/components/ui/button";
import { goodsSize, goodsTitle } from "@/lib/catalog/goods-words";

import { describeDesignError } from "../errors";
import {
  listedVariants,
  variantTitle,
  type DesignableCatalogue,
} from "./new-design-dialog-products";

import type { Gate } from "../project-rules";

/** Two rows of four; the rest is in the dialog, which can be searched. */
const FIRST = 8;
const GRID = "grid grid-cols-2 gap-x-4 gap-y-9 lg:grid-cols-4 lg:gap-x-6";
const FIELD = "h-48 rounded-[var(--r-md)] lg:h-68";

function Goods({
  projectId,
  catalogue,
}: {
  projectId: string;
  catalogue: Extract<DesignableCatalogue, { status: "ready" }>;
}) {
  return (
    <ul aria-label="Sản phẩm in được" className={GRID}>
      {listedVariants(catalogue.products)
        .slice(0, FIRST)
        .map((variant) => (
          <li key={variant.slug}>
            <Link
              href={STORE_ROUTES.design.newFor(variant.slug, projectId)}
              className="block rounded-[var(--r-md)]"
            >
              <ProductPane
                said={[variant.sku, variant.productTitle, variant.name]}
                size={goodsSize(variantTitle(variant), variant.sku)}
                imageSrc={variant.image ?? variant.productImage}
                sizes="(min-width: 64rem) 22rem, 50vw"
                className={FIELD}
              />
              <span className="text-support mt-3 block font-semibold text-pretty">
                {goodsTitle(variantTitle(variant), variant.sku)}
              </span>
            </Link>
          </li>
        ))}
    </ul>
  );
}

/** A project with nothing in it yet: the goods a design can start on, each one step from the design tool. */
export function ProjectStart({
  projectId,
  catalogue,
  createGate,
  onShowAll,
  onMoveIn,
}: {
  projectId: string;
  catalogue: DesignableCatalogue;
  /** A phone cannot open the design tool: the cover says so, and no goods lead there. */
  createGate: Gate;
  onShowAll: () => void;
  onMoveIn: () => void;
}) {
  const { status } = catalogue;
  const allowed = createGate.allowed;
  const read = useEffectEvent(() => catalogue.onSearch(""));
  useEffect(() => {
    if (allowed) read();
  }, [allowed]);
  return (
    <DeskSection
      id="project-start"
      title={allowed ? "Bắt đầu từ một sản phẩm" : "Dự án chưa có bản thiết kế"}
      aside={
        <Button type="button" variant="link" onClick={onMoveIn}>
          Chuyển bản có sẵn vào đây
        </Button>
      }
    >
      {!allowed ? null : status === "error" ? (
        <Notice
          urgent
          title="Chưa tải được danh sách sản phẩm"
          onRetry={catalogue.onRetry}
          retrying={catalogue.retrying}
        >
          {describeDesignError(catalogue.error)}
        </Notice>
      ) : status === "loading" ? (
        <div role="status" aria-label="Đang tải danh sách sản phẩm" className={GRID}>
          {Array.from({ length: FIRST }, (_, index) => (
            <div
              key={index}
              aria-hidden="true"
              className="animate-pulse motion-reduce:animate-none"
            >
              <div className={`bg-bg-muted ${FIELD}`} />
              <div className="bg-bg-muted mt-3 h-5 w-3/5 rounded-[var(--r-sm)]" />
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-8">
          <Goods projectId={projectId} catalogue={catalogue} />
          {listedVariants(catalogue.products).length > FIRST || catalogue.more ? (
            <Button type="button" variant="outline" onClick={onShowAll}>
              Xem mọi sản phẩm in được
            </Button>
          ) : null}
        </div>
      )}
    </DeskSection>
  );
}
