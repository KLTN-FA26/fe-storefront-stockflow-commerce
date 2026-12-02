"use client";

import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useState } from "react";

import { STORE_ROUTES } from "@/constants";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useDebouncedValue } from "@/hooks/use-debounced-value";

import {
  ProductList,
  type DesignableCatalogue,
  type DesignableProduct,
} from "./new-design-dialog-products";
import { VariantChoice } from "./variant-choice";

export type {
  DesignableCatalogue,
  DesignableProduct,
  DesignableVariant,
  MoreProducts,
} from "./new-design-dialog-products";

/** The search box appears from this many printable products (or when there are further pages to search through). */
const SEARCH_FROM = 8;

/** The catalogue is asked this long after typing stops (one request per settled text). */
const SEARCH_DEBOUNCE_MS = 300;

/**
 * "Thiết kế mới" (spec §6.3): product (searched in the catalogue), then one of its variants a design may start on
 * (the BE lists only those, Q11); the launcher opens for it.
 */
export function NewDesignDialog({
  catalogue,
  open,
  onOpenChange,
  projectId,
}: {
  catalogue: DesignableCatalogue;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The project the new design joins (the project page); none from "Thiết kế của tôi". */
  projectId?: string;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-bg-surface border-border-default max-h-[90dvh] gap-4 overflow-y-auto rounded-[var(--r-xl)] border p-[var(--card-pad)] shadow-[var(--sh-lg)] ring-0 sm:max-w-md">
        {/* The content unmounts when the dialog closes: it opens again with nothing chosen. */}
        <NewDesignForm
          catalogue={catalogue}
          projectId={projectId}
          onCancel={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

function NewDesignForm({
  catalogue,
  projectId,
  onCancel,
}: {
  catalogue: DesignableCatalogue;
  projectId: string | undefined;
  onCancel: () => void;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  // The product itself, not its id: a later search may leave it out of the list.
  const [picked, setPicked] = useState<DesignableProduct | null>(null);
  // The chosen variant's storefront slug.
  const [variant, setVariant] = useState<string | null>(null);
  const searched = useDebouncedValue(query, SEARCH_DEBOUNCE_MS).trim();
  const search = useEffectEvent((text: string | null) => catalogue.onSearch(text));
  useEffect(() => {
    search(searched);
  }, [searched]);
  // Closing drops the search and stops the page reading the catalogue until the dialog opens again.
  useEffect(() => () => search(null), []);
  // The only printable product is chosen for the customer (R6); a list the customer searched is theirs to pick from.
  const listed = catalogue.status === "ready" && !catalogue.stale ? catalogue.products : [];
  const only =
    catalogue.status === "ready" &&
    catalogue.more === null &&
    searched === "" &&
    listed.length === 1
      ? (listed[0] ?? null)
      : null;
  const product = picked ?? only;
  // A search box for a handful of products is a hurdle, not a help: it comes with a long list.
  // Not while the catalogue loads (or failed): the box would appear and then vanish for a short list.
  const searchable =
    query !== "" ||
    (catalogue.status === "ready" &&
      (catalogue.more !== null || catalogue.products.length >= SEARCH_FROM));
  const accepted = product !== null && variant !== null;
  // What is still missing, named under the button (R7).
  const missing = accepted
    ? null
    : !product
      ? "Chọn sản phẩm và quy cách để tiếp tục"
      : "Chọn quy cách để tiếp tục";

  return (
    <>
      <DialogHeader>
        <DialogTitle className="text-ink-primary text-lg font-semibold">Thiết kế mới</DialogTitle>
        <DialogDescription className="text-ink-secondary text-sm">
          {projectId
            ? "Chọn sản phẩm in được, rồi chọn quy cách. Bản mới sẽ nằm trong dự án này."
            : "Chọn sản phẩm in được, rồi chọn quy cách bạn muốn thiết kế."}
        </DialogDescription>
      </DialogHeader>

      <div className="space-y-2">
        {searchable ? (
          <>
            <Label htmlFor="design-product-search" className="text-ink-primary text-sm font-medium">
              Tìm sản phẩm
            </Label>
            <Input
              id="design-product-search"
              type="search"
              value={query}
              placeholder="Gõ tên sản phẩm, ví dụ: ly giấy"
              onChange={(event) => setQuery(event.target.value)}
              className="min-h-11 rounded-[var(--r-md)]"
            />
          </>
        ) : (
          <p className="text-ink-primary text-sm font-medium">Sản phẩm in được</p>
        )}
        <ProductList
          catalogue={catalogue}
          picked={product?.productId ?? null}
          onPick={(next) => {
            setPicked(next);
            setVariant(null);
          }}
        />
      </div>

      {product ? (
        <VariantChoice
          key={product.productId}
          productTitle={product.title}
          variants={product.variants}
          value={variant}
          onChange={setVariant}
        />
      ) : null}

      <DialogFooter className="gap-2">
        <Button
          type="button"
          variant="outline"
          className="min-h-11 rounded-[var(--r-md)] px-4"
          onClick={onCancel}
        >
          Huỷ
        </Button>
        <Button
          type="button"
          className="min-h-11 rounded-[var(--r-md)] px-4"
          disabled={!accepted}
          onClick={() => {
            if (variant) router.push(STORE_ROUTES.design.newFor(variant, projectId));
          }}
        >
          Bắt đầu
        </Button>
      </DialogFooter>
      {missing ? (
        <p role="status" className="text-ink-secondary text-right text-sm">
          {missing}
        </p>
      ) : null}
    </>
  );
}
