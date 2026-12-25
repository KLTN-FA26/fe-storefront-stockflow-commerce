"use client";

import { useState } from "react";

import { SITE_PAGES } from "@/constants/site-pages";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format/date";
import { formatNumber } from "@/lib/format/number";

import { IntentLink } from "../../intent-link";
import {
  MARKET_PRICES_READ_ON,
  type MarketPriceRow,
  type MarketRange,
  rangeOf,
  rowsOf,
} from "../data/market-prices";
import type { PrintFacts, PrintLayout } from "../data/print-facts";
import { QUANTITIES, type Quantity } from "../data/quantities";
import { adviceOn } from "./advice";
import type { ShelfProduct } from "./facts";
import { PriceList } from "./price-list";
import { PriceRange } from "./price-range";
import css from "./price.module.css";
import { RadioLine } from "./radio-line";

const OURS = "Giá của Quý khách do nhân viên kinh doanh báo theo thiết kế và số lượng.";
/** The cup beside the price wears the visitor's two inks, and the price is that of a print in one. */
const PICTURED = "Ly trong hình in nhiều hơn 1 màu.";

/** The whole of it in one sentence, for whoever hears it. */
const spoken = (range: MarketRange | null, quantity: Quantity) =>
  range
    ? `${formatNumber(range.low)} đến ${formatNumber(range.high)} đồng mỗi cái khi đặt ${formatNumber(quantity)} cái, chưa phải giá của chúng tôi.`
    : `Chưa đủ dữ liệu cho ${formatNumber(quantity)} cái: chưa có hai đơn vị công bố giá cùng quy cách và số lượng.`;

/**
 * What a piece of the product in front costs at other printers: the range they publish, whose it is not, and for how
 * many pieces; then how so many are best printed in the layout it stands in. It stands where the product's name and
 * sheet have stood; the products beside it do not move.
 */
export function PriceWords({
  product,
  layout,
  facts,
  quantity,
  onQuantity,
}: {
  product: ShelfProduct;
  layout: PrintLayout;
  facts: PrintFacts | null;
  quantity: Quantity;
  onQuantity: (quantity: Quantity) => void;
}) {
  return (
    <div data-copy="price" className={css.price}>
      <h2 id="price-title" tabIndex={-1} className="text-support outline-none">
        Giá thị trường
      </h2>
      {/* Another product is another price list: it begins at its own first size, and nothing counts over to it. */}
      <Priced
        key={product.code}
        product={product}
        advice={adviceOn(facts, product.code, layout, quantity)}
        quantity={quantity}
        onQuantity={onQuantity}
      />
    </div>
  );
}

function Priced({
  product,
  advice,
  quantity,
  onQuantity,
}: {
  product: ShelfProduct;
  advice: string | null;
  quantity: Quantity;
  onQuantity: (quantity: Quantity) => void;
}) {
  const rows = rowsOf(product.code);
  const [size, setSize] = useState(rows[0]?.size);
  /** What a press has changed the price to. */
  const [told, setTold] = useState("");
  const row = rows.find((each) => each.size === size);
  const range = row ? rangeOf(row, quantity) : null;
  const tell = (of: MarketPriceRow | undefined, pieces: Quantity) =>
    setTold(spoken(of ? rangeOf(of, pieces) : null, pieces));
  return (
    <>
      <p className={css.what}>{row ? `${row.product} ${row.size}, ${row.print}` : product.name}</p>
      <div className={css.answer}>
        {range ? (
          <PriceRange range={range} />
        ) : (
          <p aria-hidden className={css.none}>
            Chưa đủ dữ liệu
          </p>
        )}
        <p aria-hidden className="text-read">
          {range
            ? "đồng mỗi cái, chưa phải giá của chúng tôi"
            : "Chưa có hai đơn vị công bố giá cùng quy cách và số lượng."}
        </p>
        <p className="sr-only">{spoken(range, quantity)}</p>
      </div>
      <RadioLine
        legend="Số lượng"
        options={QUANTITIES}
        value={quantity}
        words={(each) => `${formatNumber(each)} cái`}
        onPick={(next) => {
          onQuantity(next);
          tell(row, next);
        }}
      />
      {row && rows.length > 1 ? (
        <RadioLine
          legend="Kích cỡ"
          options={rows.map((each) => each.size)}
          value={row.size}
          onPick={(next) => {
            setSize(next);
            tell(
              rows.find((each) => each.size === next),
              quantity,
            );
          }}
        />
      ) : null}
      {advice ? <p className={cn("text-support", css.advice)}>{advice}</p> : null}
      <div className={css.about}>
        <p className="text-note">
          {[
            row && range
              ? `Giá do ${row.pages.length} đơn vị khác công bố trên trang của họ, đọc ngày ${formatDate(MARKET_PRICES_READ_ON)}.`
              : null,
            range ? (row?.note ?? (row?.print === "in 1 màu" ? PICTURED : null)) : null,
            OURS,
          ]
            .filter(Boolean)
            .join(" ")}
        </p>
        <div className={css.links}>
          <IntentLink href={SITE_PAGES.printMethods.href} className="text-support">
            <span className="m-underline">Công nghệ in</span>
          </IntentLink>
          <PriceList code={product.code} size={row?.size} quantity={quantity} />
        </div>
      </div>
      <p aria-live="polite" className="sr-only">
        {told}
      </p>
    </>
  );
}
