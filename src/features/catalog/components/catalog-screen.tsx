"use client";

import { parseAsString, useQueryStates } from "nuqs";

import { DeskSection } from "@/components/storefront/desk/desk-page";
import { STORE_ROUTES } from "@/constants";
import { useSignedIn } from "@/lib/auth/use-signed-in";

import { groupByKind, kindAnchor, kindAt, kindIdOf, kindName, KINDS } from "../kinds";
import { useMayDesign, useWholeCatalog } from "../queries";
import { CatalogCover } from "./catalog-cover";
import {
  CatalogLoadError,
  CatalogLoading,
  NoProducts,
  SignInRequired,
  catalogBody,
} from "./catalog-states";
import { GoodsList } from "./goods-list";
import { KindGoods, NothingOfKind } from "./kind-goods";
import { KindTabs } from "./kind-tabs";
import { WindowNote, isWindowFull } from "./window-note";

/** The kind that is shown, all of them without one. Older addresses name one of the goods (`size`): its kind is meant. */
const PLACE = { kind: parseAsString, size: parseAsString };

/** This place of the catalogue, to come back to after signing in. */
function here(kind: string | null, size: string | null) {
  const params = new URLSearchParams();
  if (kind) params.set("kind", kind);
  if (size) params.set("size", size);
  return params.size ? `${STORE_ROUTES.catalog.list}?${params}` : STORE_ROUTES.catalog.list;
}

/**
 * `/catalog`: everything we print on. What is sold is the variant, so each has a card; the product is the kind they
 * stand under and are filtered by, at the address the public page calls it by (`?kind=cup-pet`).
 */
export function CatalogScreen({
  title = "Danh mục đặt in",
}: {
  /** What the page it stands on is called. */
  title?: string;
}) {
  const signedIn = useSignedIn();
  const [place, setPlace] = useQueryStates(PLACE, { history: "push", scroll: true });
  const enabled = signedIn === true;
  const { data, isPending, isFetching, error, refetch } = useWholeCatalog(undefined, enabled);
  const mayDesign = useMayDesign(enabled);

  if (signedIn === false) return <SignInRequired from={here(place.kind, place.size)} />;
  if (error && !data) {
    return (
      <div data-full="">
        <CatalogCover title={title} />
        <div className={catalogBody}>
          <CatalogLoadError
            title="Chưa tải được danh sách sản phẩm"
            error={error}
            onRetry={() => void refetch()}
            retrying={isFetching}
          />
        </div>
      </div>
    );
  }
  if (signedIn === undefined || isPending) return <CatalogLoading title={title} />;
  const cards = data?.items ?? [];
  if (cards.length === 0) {
    return (
      <div data-full="">
        <CatalogCover title={title} />
        <div className={catalogBody}>
          <NoProducts />
        </div>
      </div>
    );
  }
  const groups = groupByKind(cards, { bySizes: true });
  const sized = cards.find(({ slug }) => slug === place.size);
  const kind = (place.kind && kindAt(place.kind)) || (sized ? kindIdOf(sized) : null);
  const tabs = KINDS.map((one) => ({
    ...one,
    count: groups.find(({ id }) => id === one.id)?.cards.length ?? 0,
  })).filter(({ id, count }) => count > 0 || id === kind);
  const shown = kind
    ? [{ id: kind, name: kindName(kind), cards: groups.find(({ id }) => id === kind)?.cards ?? [] }]
    : groups;
  return (
    <div data-full="">
      <CatalogCover title={title}>
        <p>Chọn loại sản phẩm, rồi chọn cỡ cần in.</p>
      </CatalogCover>
      <div className="pt-4">
        <KindTabs
          kinds={tabs}
          total={cards.length}
          active={kind}
          onChange={(next) => void setPlace({ kind: next && kindAnchor(next), size: null })}
        />
      </div>
      <div className={catalogBody}>
        <div className="space-y-14">
          {shown.map(({ id, name, cards: own }) => (
            <DeskSection
              key={id}
              id={`kind-${kindAnchor(id)}`}
              title={<span className="text-section">{name}</span>}
            >
              {own.length === 0 ? (
                <NothingOfKind />
              ) : id === "OTHER" ? (
                <GoodsList label={name} variants={own} mayDesign={mayDesign} />
              ) : (
                <KindGoods label={`Các cỡ ${name}`} variants={own} mayDesign={mayDesign} />
              )}
            </DeskSection>
          ))}
        </div>
        {isWindowFull(data?.totalElements) ? <WindowNote sort="default" /> : null}
      </div>
    </div>
  );
}
