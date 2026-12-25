"use client";

import Link from "next/link";
import { parseAsString, useQueryStates } from "nuqs";

import { cta } from "@/components/storefront/cta";
import { CHAT_WITH_SALES, STORE_ROUTES } from "@/constants";
import { onTone } from "@/constants/tones";
import { useSignedIn } from "@/lib/auth/use-signed-in";
import { cn } from "@/lib/cn";

import {
  groupByKind,
  kindAnchor,
  kindAt,
  kindIdOf,
  kindName,
  kindTone,
  KINDS,
  sizesOf,
  usualOf,
  type CatalogPrint,
  type KindId,
} from "../kinds";
import { useMayDesign, usePrepareVariant, useWholeCatalog } from "../queries";
import { CatalogCover } from "./catalog-cover";
import { CatalogStage } from "./catalog-stage";
import { CatalogLoadError, NoProducts, SignInRequired, catalogBody } from "./catalog-states";
import { GoodsList } from "./goods-list";
import { KindTabs } from "./kind-tabs";
import { BareGoods, SizeRow } from "./size-row";
import css from "./size-stage.module.css";
import { SizeWords } from "./size-words";
import { WindowNote, isWindowFull } from "./window-note";

import type { ReactNode } from "react";
import type { CatalogVariantCard } from "../types";

/** The kind of goods and the size that stand on the stage. */
const PLACE = { kind: parseAsString, size: parseAsString };

/** This place of the catalogue, to come back to after signing in. */
function here(kind: string | null, size: string | null) {
  const params = new URLSearchParams();
  if (kind) params.set("kind", kind);
  if (size) params.set("size", size);
  return params.size ? `${STORE_ROUTES.catalog.list}?${params}` : STORE_ROUTES.catalog.list;
}

/** What is on sale of one kind: its sizes on the floor, one of them picked, and what is said and done about that one. */
function KindOnStage({
  kind,
  cards,
  asked,
  least,
  onPick,
  mayDesign,
  renderDesign,
}: {
  kind: KindId;
  cards: readonly CatalogVariantCard[];
  asked: string | null;
  least: number | undefined;
  onPick: (slug: string) => void;
  mayDesign: (slug: string) => boolean | undefined;
  renderDesign: ((slug: string) => ReactNode) | undefined;
}) {
  const prepare = usePrepareVariant();
  const sizes = sizesOf(cards);
  const picked = sizes.find(({ card }) => card.slug === asked) ?? usualOf(sizes);
  if (!picked) return null;
  const { slug, variantId } = picked.card;
  const design = mayDesign(slug) === false ? null : renderDesign?.(slug);
  return (
    <>
      <div className={css.words}>
        <SizeWords kind={kind} size={picked} least={least} />
      </div>
      <SizeRow sizes={sizes} picked={slug} onPick={onPick} onNear={prepare} />
      <div {...onTone("moss")} className={cn("text-ink-primary", css.act)}>
        {design}
        <Link
          href={STORE_ROUTES.chat.about("VARIANT", variantId)}
          className={cta({ size: "screen", look: design ? "outline" : "solid" })}
        >
          Hỏi báo giá
        </Link>
        <Link
          href={STORE_ROUTES.catalog.detail(slug)}
          className="text-support inline-flex min-h-13 items-center font-semibold underline underline-offset-4"
        >
          Xem chi tiết
        </Link>
      </div>
    </>
  );
}

/** A product of the public page that is not on sale here yet: it is made to order by asking. */
function NothingOfKind({ kind }: { kind: KindId }) {
  return (
    <>
      <div className={css.words}>
        <h2 className="heading-page text-chapter text-balance">{kindName(kind)}</h2>
        <p className="text-read mt-4 max-w-[32em]">
          Danh mục chưa có cỡ nào của loại này. Quý khách cho chúng tôi biết cỡ cần in.
        </p>
      </div>
      <BareGoods name={kindName(kind)} />
      <div {...onTone("moss")} className={cn("text-ink-primary", css.act)}>
        <Link href={STORE_ROUTES.chat.list} className={cta({ size: "screen" })}>
          {CHAT_WITH_SALES}
        </Link>
      </div>
    </>
  );
}

/**
 * `/catalog`: what we print on, one kind of goods at a time with all its sizes, and from there into the design. The kinds
 * are the products of the public page, which leads here by the same address (`?kind=cup-pet`).
 */
export function CatalogScreen({
  print,
  renderDesign,
}: {
  print?: CatalogPrint | undefined;
  /** The design feature's way in for a variant, composed by the page: catalog never imports design. */
  renderDesign?: (slug: string) => ReactNode;
}) {
  const signedIn = useSignedIn();
  const [place, setPlace] = useQueryStates(PLACE, { history: "push", scroll: false });
  const enabled = signedIn === true;
  const { data, isPending, isFetching, error, refetch } = useWholeCatalog(undefined, enabled);
  const mayDesign = useMayDesign(enabled);

  if (signedIn === false) return <SignInRequired from={here(place.kind, place.size)} />;
  if (error && !data) {
    return (
      <div data-full="">
        <CatalogCover title="Danh mục đặt in" />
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
  const asked = place.kind ? kindAt(place.kind) : null;
  if (signedIn === undefined || isPending) {
    return (
      <div data-full="">
        <CatalogStage tone={asked ? kindTone(asked) : "ochre"} busy />
      </div>
    );
  }
  const cards = data?.items ?? [];
  const groups = groupByKind(cards, { bySizes: true });
  const [first] = groups;
  if (!first) {
    return (
      <div data-full="">
        <CatalogCover title="Danh mục đặt in" />
        <div className={catalogBody}>
          <NoProducts />
        </div>
      </div>
    );
  }
  const sized = cards.find(({ slug }) => slug === place.size);
  const kind = asked ?? (sized ? kindIdOf(sized) : first.id);
  const own = groups.find(({ id }) => id === kind)?.cards ?? [];
  const shown = KINDS.filter(({ id }) => id === kind || groups.some((group) => group.id === id));
  const other = kind === "OTHER" && own.length > 0;
  return (
    <div data-full="">
      <CatalogStage
        tone={kindTone(kind)}
        tabs={
          <KindTabs
            kinds={shown}
            active={kind}
            onChange={(next) => void setPlace({ kind: kindAnchor(next), size: null })}
          />
        }
        low={other}
      >
        {other ? null : own.length > 0 ? (
          <KindOnStage
            // Another kind comes in with goods of its own; the words and the way on are read anew with them.
            key={kind}
            kind={kind}
            cards={own}
            asked={place.size}
            least={print?.least[kind]}
            onPick={(slug) => void setPlace({ size: slug }, { history: "replace" })}
            mayDesign={mayDesign}
            renderDesign={renderDesign}
          />
        ) : (
          <NothingOfKind kind={kind} />
        )}
      </CatalogStage>
      {other || isWindowFull(data?.totalElements) ? (
        <div className={catalogBody}>
          {other ? <GoodsList label={kindName(kind)} variants={own} mayDesign={mayDesign} /> : null}
          {isWindowFull(data?.totalElements) ? <WindowNote sort="default" /> : null}
        </div>
      ) : null}
    </div>
  );
}
