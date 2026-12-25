"use client";

import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useState } from "react";

import { STORE_ROUTES } from "@/constants";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useDebouncedValue } from "@/hooks/use-debounced-value";

import {
  VariantGrid,
  listedVariants,
  type DesignableCatalogue,
  type ListedVariant,
} from "./new-design-dialog-products";

export type {
  DesignableCatalogue,
  DesignableProduct,
  DesignableVariant,
  MoreProducts,
} from "./new-design-dialog-products";

/** The search box appears from this many variants (or when there are further pages to search through). */
const SEARCH_FROM = 8;

/** The catalogue is asked this long after typing stops (one request per settled text). */
const SEARCH_DEBOUNCE_MS = 300;

/**
 * "Thiết kế mới" (spec §6.3): one variant a design may start on, picked from picture tiles (the storefront sells
 * variants, kltn-docs 13 2026-12-02; the BE lists only those a design may start on, Q11); the launcher opens for it.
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
  /** The project the new design joins (the project page). */
  projectId?: string;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-bg-surface border-border-default flex h-[min(88dvh,46rem)] flex-col gap-4 overflow-hidden rounded-[var(--r-xl)] border p-[var(--card-pad)] shadow-[var(--sh-lg)] ring-0 sm:max-w-[min(72rem,calc(100%-3rem))]">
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
  // The variant itself, not its slug alone: a later search may leave it out of the grid.
  const [picked, setPicked] = useState<ListedVariant | null>(null);
  const searched = useDebouncedValue(query, SEARCH_DEBOUNCE_MS).trim();
  const search = useEffectEvent((text: string | null) => catalogue.onSearch(text));
  useEffect(() => {
    search(searched);
  }, [searched]);
  // Closing drops the search and stops the page reading the catalogue until the dialog opens again.
  useEffect(() => () => search(null), []);
  const listed =
    catalogue.status === "ready" && !catalogue.stale ? listedVariants(catalogue.products) : [];
  // The only printable variant is chosen for the customer (R6); a list the customer searched is theirs to pick from.
  const only =
    catalogue.status === "ready" &&
    catalogue.more === null &&
    searched === "" &&
    listed.length === 1
      ? (listed[0] ?? null)
      : null;
  const chosen = picked ?? only;
  // A search box for a handful of variants is a hurdle, not a help: it comes with a long list.
  // Not while the catalogue loads (or failed): the box would appear and then vanish for a short list.
  const searchable =
    query !== "" ||
    (catalogue.status === "ready" &&
      (catalogue.more !== null || listedVariants(catalogue.products).length >= SEARCH_FROM));

  return (
    <>
      <DialogHeader>
        <DialogTitle className="text-ink-primary text-lg font-semibold">Thiết kế mới</DialogTitle>
        <DialogDescription className="text-ink-secondary text-sm">
          {projectId
            ? "Chọn sản phẩm Quý khách muốn thiết kế. Bản mới sẽ nằm trong dự án này."
            : "Chọn sản phẩm Quý khách muốn thiết kế."}
        </DialogDescription>
      </DialogHeader>

      {searchable ? (
        <div className="space-y-2">
          <Label htmlFor="design-product-search" className="sr-only">
            Tìm sản phẩm
          </Label>
          <Input
            id="design-product-search"
            type="search"
            value={query}
            placeholder="Tìm theo tên hoặc mã hàng, ví dụ: ly giấy"
            onChange={(event) => setQuery(event.target.value)}
            className="min-h-11 rounded-[var(--r-md)]"
          />
        </div>
      ) : null}

      <div className="min-h-0 flex-1 overflow-y-auto pr-1">
        <VariantGrid catalogue={catalogue} value={chosen?.slug ?? null} onChange={setPicked} />
      </div>

      <footer className="border-border-default -mx-[var(--card-pad)] -mb-[var(--card-pad)] flex flex-wrap items-center gap-3 border-t px-[var(--card-pad)] py-3">
        <p role="status" className="text-ink-secondary min-w-0 text-sm">
          {chosen ? (
            <>
              Đã chọn{" "}
              <span className="text-ink-primary font-medium">
                {chosen.name ?? chosen.productTitle}
              </span>{" "}
              <span className="font-mono text-xs">{chosen.sku}</span>
            </>
          ) : (
            "Chọn sản phẩm để tiếp tục"
          )}
        </p>
        <div className="ml-auto flex gap-2">
          <Button
            type="button"
            variant="outline"
            className="min-h-11 rounded-[var(--r-md)] px-4"
            onClick={onCancel}
          >
            Hủy
          </Button>
          <Button
            type="button"
            className="min-h-11 rounded-[var(--r-md)] px-4"
            disabled={chosen === null}
            onClick={() => {
              if (chosen) router.push(STORE_ROUTES.design.newFor(chosen.slug, projectId));
            }}
          >
            Bắt đầu
          </Button>
        </div>
      </footer>
    </>
  );
}
