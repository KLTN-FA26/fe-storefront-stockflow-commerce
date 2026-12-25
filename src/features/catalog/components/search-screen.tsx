"use client";

import Link from "next/link";
import { parseAsInteger, parseAsString, useQueryState } from "nuqs";
import { useEffect } from "react";

import { STORE_ROUTES } from "@/constants";
import { ListPagination } from "@/components/storefront/list-pagination";
import { ProductGridSkeleton } from "@/components/storefront/product-grid";
import { useSignedIn } from "@/lib/auth/use-signed-in";
import { cn } from "@/lib/cn";

import { publishCurrentSearch } from "../current-search-store";
import { CATALOG_PAGE_SIZE, useCatalogVariants, useMayDesign } from "../queries";
import { CATALOG_QUERY_MAX, CATALOG_RESULT_WINDOW } from "../schemas";
import { readSort, toApiSort } from "../sorts";
import { CatalogCover } from "./catalog-cover";
import { CatalogLoadError, SearchLoading, SignInRequired, catalogBody } from "./catalog-states";
import { GoodsList } from "./goods-list";
import { KindDoors } from "./kind-doors";
import { SortSelect } from "./sort-select";
import { WindowNote, isWindowFull } from "./window-note";

import type { CatalogSort } from "../sorts";

const pageParser = parseAsInteger.withDefault(1).withOptions({ history: "push", scroll: true });

/** This search's own address, to come back to after signing in. */
function here(q: string | undefined, sort: CatalogSort, page: number) {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (sort !== "default") params.set("sort", sort);
  if (page > 1) params.set("page", String(page));
  return params.size ? `${STORE_ROUTES.catalog.search}?${params}` : STORE_ROUTES.catalog.search;
}

/** So few hits leave most of the page empty: the goods by their kinds are the way on. */
const FEW = 4;

/** Beside the kinds. */
const allGoods = (
  <Link
    href={STORE_ROUTES.catalog.list}
    className="text-note inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
  >
    Xem tất cả sản phẩm
  </Link>
);

/**
 * `/search?q=` (SCRUM-469), the results of the header's box: the best matches first, a page at a time. Without a text it
 * asks for one and calls nothing; `/catalog?q=` redirects here (next.config.ts).
 */
export function SearchScreen() {
  const signedIn = useSignedIn();
  const [urlPage, setPage] = useQueryState("page", pageParser);
  const [rawQuery, setQuery] = useQueryState("q", parseAsString);
  const [rawSort, setSort] = useQueryState("sort", parseAsString);
  // Whatever the address says, only what the BE accepts is sent (q ≤ 100, page ≥ 1, known sort).
  const query = [...(rawQuery?.trim() ?? "")].slice(0, CATALOG_QUERY_MAX).join("") || undefined;
  const sort = readSort(rawSort);
  const page = Number.isInteger(urlPage) && urlPage >= 1 ? urlPage : 1;
  const enabled = signedIn === true && query !== undefined;

  const { data, isPending, isFetching, isPlaceholderData, error, refetch } = useCatalogVariants(
    { q: query, sort: toApiSort(sort), page, size: CATALOG_PAGE_SIZE },
    enabled,
  );
  const mayDesign = useMayDesign(enabled);

  // Tell the header box what is searched (the text, a sort the BE accepts), and nothing once the page is left.
  const shownSort = sort === "default" ? undefined : sort;
  useEffect(() => {
    publishCurrentSearch({ q: query, sort: shownSort });
    return () => publishCurrentSearch(undefined);
  }, [query, shownSort]);

  // Bring an out-of-range page back to a real one (replace, so Back skips the bad URL).
  useEffect(() => {
    if (urlPage !== page) void setPage(page, { history: "replace" });
    else if (data && !isPlaceholderData && page > Math.max(data.totalPages, 1)) {
      void setPage(Math.max(data.totalPages, 1), { history: "replace" });
    }
  }, [urlPage, page, data, isPlaceholderData, setPage]);

  if (signedIn === undefined) return <SearchLoading />;
  if (!signedIn) return <SignInRequired from={here(query, sort, page)} />;
  if (!query) {
    return (
      <div data-full="">
        <CatalogCover title="Tìm sản phẩm">
          <p>Gõ tên hoặc mã hàng vào ô tìm phía trên, có dấu hay không dấu đều được.</p>
        </CatalogCover>
        <div className={catalogBody}>
          <KindDoors aside={allGoods} />
        </div>
      </div>
    );
  }

  const clear = () => {
    void setQuery(null);
    void setPage(1);
  };
  const full = isWindowFull(data?.totalElements);
  const found = data?.totalElements ?? 0;
  const nothing = data !== undefined && found === 0;
  const failed = error !== null && !data;
  return (
    <div data-full="">
      <CatalogCover
        title={nothing ? `Không tìm thấy “${query}”` : `Kết quả cho “${query}”`}
        action={
          found > 1 ? (
            <SortSelect
              sort={sort}
              searching
              onChange={(next) => {
                void setSort(next === "default" ? null : next);
                void setPage(1);
              }}
            />
          ) : undefined
        }
      >
        <div className="flex min-h-11 flex-wrap items-center gap-x-5">
          {/* The count is announced when it changes; loading is announced by the skeleton. */}
          <p aria-live="polite" className="tabular-nums">
            {failed ? null : !data ? (
              "Đang tìm..."
            ) : nothing ? (
              <>
                <span className="sr-only">0 sản phẩm phù hợp. </span>
                Quý khách thử từ ngắn hơn, hoặc xem theo loại.
              </>
            ) : (
              `${full ? `${CATALOG_RESULT_WINDOW}+` : found} sản phẩm phù hợp`
            )}
          </p>
          {data ? (
            <button
              type="button"
              onClick={clear}
              className="text-note min-h-11 cursor-pointer font-semibold underline underline-offset-4"
            >
              Xóa tìm kiếm
            </button>
          ) : null}
        </div>
      </CatalogCover>
      <div className={catalogBody}>
        {nothing || failed ? null : <h2 className="sr-only">Sản phẩm tìm thấy</h2>}
        {isPending ? (
          <ProductGridSkeleton />
        ) : failed ? (
          <CatalogLoadError
            title="Chưa tải được kết quả tìm kiếm"
            error={error}
            onRetry={() => void refetch()}
            retrying={isFetching}
          />
        ) : !data || nothing ? (
          <KindDoors aside={allGoods} />
        ) : (
          <>
            <div aria-busy={isPlaceholderData} className={cn(isPlaceholderData && "opacity-60")}>
              <GoodsList
                label="Sản phẩm"
                plainTitle="Phụ kiện và hàng khác"
                variants={data.items}
                mayDesign={mayDesign}
              />
            </div>
            <ListPagination
              label="Phân trang sản phẩm"
              page={data.page}
              totalPages={data.totalPages}
              hasPrevious={data.hasPrevious}
              hasNext={data.hasNext}
              busy={isPlaceholderData}
              onPageChange={(next) => void setPage(next)}
            />
            {found < FEW ? (
              <div className="mt-16">
                <KindDoors aside={allGoods} />
              </div>
            ) : null}
          </>
        )}
        {full ? <WindowNote query={query} sort={sort} /> : null}
      </div>
    </div>
  );
}
