"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import type { PrintFacts } from "./data/print-facts";
import type { SheetHandle } from "./flat-sheet";
import css from "./product-showcase.module.css";
import { chooseLayout, chooseProduct, chooseQuantity, useChoice } from "./showcase/choice";
import { shelfProducts } from "./showcase/facts";
import { PriceWords } from "./showcase/price-words";
import { ProductRow } from "./showcase/product-row";
import { ShelfWords } from "./showcase/shelf-words";
import { type Bodies, mountStage, type ShelfStage } from "./showcase/stage";
import { useShopName } from "./shop-name";

const PANEL = "shelf-panel";

/**
 * What is printed on, at the journey's end: the things that arrive, standing on the ground the truck has just left,
 * each wearing the name typed at the top of the page. One stands in front and is told of at the left; pressed, another
 * walks up in its place. Then the camera goes on into its ink (showcase/stage.ts). Product types, layouts, methods and
 * every size are the print configuration's (`print-facts.ts`), or its seed, without sizes, while the endpoint is silent.
 */
export function ProductShowcase({ facts }: { facts: PrintFacts | null }) {
  const products = useMemo(() => shelfProducts(facts), [facts]);
  const { printedName: name, ink } = useShopName();
  const { index, product, layoutOf, quantity } = useChoice(products);
  const host = useRef<HTMLElement>(null);
  const goods = useRef<HTMLDivElement>(null);
  const side = useRef<HTMLDivElement>(null);
  const cost = useRef<HTMLDivElement>(null);
  const words = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLDivElement>(null);
  const stage = useRef<ShelfStage | null>(null);
  const sheet = useRef<SheetHandle>(null);
  const [bodies, setBodies] = useState<readonly Bodies[]>([]);
  /** A product chosen at the arrows is told; one chosen itself is read out as the tab it is. */
  const [told, setTold] = useState("");
  const layouts = products.map(layoutOf);
  const worn = layouts.join();
  /** What the stage begins with, when it is mounted. */
  const first = useRef(index);

  useEffect(() => {
    const parts = {
      host: host.current,
      goods: goods.current,
      side: side.current,
      cost: cost.current,
      words: words.current,
      field: field.current,
    };
    if (!parts.host || !parts.goods || !parts.side || !parts.cost || !parts.words || !parts.field)
      return;
    const made = mountStage(
      products,
      {
        host: parts.host,
        goods: parts.goods,
        side: parts.side,
        cost: parts.cost,
        words: parts.words,
        field: parts.field,
        laid: setBodies,
        turned: () => sheet.current?.ask(),
      },
      first.current,
    );
    stage.current = made;
    // Where the journey does not run they are printed when they come near.
    const watcher = new IntersectionObserver(
      (entries) => {
        const journey = parts.host?.closest<HTMLElement>("[data-journey]");
        if (journey?.dataset.live !== "true" && entries.some((entry) => entry.isIntersecting))
          made.begin();
      },
      { rootMargin: "600px 0px" },
    );
    watcher.observe(parts.host);
    return () => {
      watcher.disconnect();
      made.dispose();
      stage.current = null;
    };
  }, [products]);

  useEffect(() => {
    stage.current?.wear({ ink, name, layouts: worn.split(",") as typeof layouts });
  }, [products, ink, name, worn]);

  useEffect(() => {
    first.current = index;
    stage.current?.choose(index);
  }, [products, index]);

  if (!product) return null;

  const choose = (next: number, itself: boolean) => {
    sheet.current?.leave();
    chooseProduct(products[next]!);
    setTold(itself ? "" : products[next]!.name);
  };

  return (
    <section ref={host} aria-labelledby="shelf-title" className={css.shelf}>
      <div ref={goods} aria-hidden className={css.goods} />
      <div ref={side} className={css.side}>
        <ProductRow
          products={products}
          chosen={index}
          bodies={bodies}
          panel={PANEL}
          onChoose={choose}
        />
        <ShelfWords
          ref={words}
          id={PANEL}
          product={product}
          layout={layouts[index]!}
          products={products}
          ink={ink}
          name={name}
          sheet={sheet}
          dressed={() => stage.current?.item(index)}
          redraw={() => stage.current?.redraw()}
          onLayout={(layout) => {
            sheet.current?.leave();
            chooseLayout(product, layout);
          }}
        />
        <p className="sr-only" aria-live="polite">
          {told}
        </p>
      </div>
      <div ref={cost} className={css.cost}>
        <PriceWords
          product={product}
          layout={layouts[index]!}
          facts={facts}
          quantity={quantity}
          onQuantity={(pieces) => chooseQuantity(product, pieces)}
        />
      </div>
      <div ref={field} aria-hidden className={css.field} />
    </section>
  );
}
