"use client";

import { parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";

import { STORE_ROUTES } from "@/constants";
import { useSignedIn } from "@/lib/auth/use-signed-in";
import { cn } from "@/lib/cn";

import { KIND_IDS, groupByKind } from "../kinds";
import { useMayDesign, useWholeCatalog } from "../queries";
import { readSort, toApiSort } from "../sorts";
import { CatalogCover, CatalogSentence } from "./catalog-cover";
import {
  CatalogLoadError,
  CatalogLoading,
  KindSkeleton,
  NoProducts,
  SignInRequired,
  catalogBody,
} from "./catalog-states";
import { GoodsShelf } from "./goods-shelf";
import { KindTabs } from "./kind-tabs";
import { SortSelect } from "./sort-select";
import { WindowNote, isWindowFull } from "./window-note";

import type { CatalogPrint, KindId } from "../kinds";
import type { CatalogSort } from "../sorts";

const kindParser = parseAsStringLiteral(KIND_IDS).withOptions({ history: "push", scroll: false });

/** This list's own address, to come back to after signing in. */
function here(kind: KindId | null, sort: CatalogSort) {
  const params = new URLSearchParams();
  if (kind) params.set("kind", kind);
  if (sort !== "default") params.set("sort", sort);
  return params.size ? `${STORE_ROUTES.catalog.list}?${params}` : STORE_ROUTES.catalog.list;
}

/** "In lụa, in offset, in flexo": how this kind of goods is printed. */
function PrintedBy({ methods = [] }: { methods?: readonly string[] | undefined }) {
  if (methods.length === 0) return null;
  const said = methods.join(", ").toLowerCase();
  return (
    <p className="text-support text-ink-secondary">
      {said.charAt(0).toUpperCase() + said.slice(1)}
    </p>
  );
}

/** `/catalog`: every variant we print on, by its kind. One read, nothing to page through. */
export function CatalogScreen({ print }: { print?: CatalogPrint | undefined }) {
  const signedIn = useSignedIn();
  const [kind, setKind] = useQueryState("kind", kindParser);
  const [rawSort, setSort] = useQueryState("sort", parseAsString);
  const sort = readSort(rawSort);
  const { data, isPending, isFetching, isPlaceholderData, error, refetch } = useWholeCatalog(
    toApiSort(sort),
    signedIn === true,
  );
  const mayDesign = useMayDesign(signedIn === true);

  if (signedIn === undefined) return <CatalogLoading />;
  if (!signedIn) return <SignInRequired from={here(kind, sort)} />;

  const groups = groupByKind(data?.items ?? [], { bySizes: sort === "default" });
  // A kind there is none of any more (an old link) shows them all.
  const active = groups.some(({ id }) => id === kind) ? kind : null;
  const shown = active ? groups.filter(({ id }) => id === active) : groups;
  return (
    <div data-full="">
      <CatalogCover
        title="Danh mục đặt in"
        foot={
          groups.length > 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-x-8">
              <KindTabs
                kinds={groups}
                total={data?.items.length ?? 0}
                active={active}
                onChange={(next) => void setKind(next)}
              />
              <SortSelect
                sort={sort}
                searching={false}
                onChange={(next) => void setSort(next === "default" ? null : next)}
              />
            </div>
          ) : (
            <div className="h-12" />
          )
        }
      >
        <CatalogSentence least={print?.least} />
      </CatalogCover>
      <div className={catalogBody} aria-busy={isPlaceholderData}>
        {isPending ? (
          <KindSkeleton />
        ) : error && !data ? (
          <CatalogLoadError
            title="Chưa tải được danh sách sản phẩm"
            error={error}
            onRetry={() => void refetch()}
            retrying={isFetching}
          />
        ) : groups.length === 0 ? (
          <NoProducts />
        ) : (
          <div className={cn("space-y-16", isPlaceholderData && "opacity-60")}>
            {shown.map((group) => (
              <GoodsShelf
                key={group.id}
                id={`kind-${group.id}`}
                title={group.name}
                aside={<PrintedBy methods={print?.methods[group.id]} />}
                variants={group.cards}
                mayDesign={mayDesign}
              />
            ))}
          </div>
        )}
        {isWindowFull(data?.totalElements) ? <WindowNote sort={sort} /> : null}
      </div>
    </div>
  );
}
