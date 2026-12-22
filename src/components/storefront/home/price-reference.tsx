"use client";

import gsap from "gsap";
import { useEffect, useMemo, useRef, useState } from "react";

import { cn } from "@/lib/cn";
import type { ProductCode } from "@/content/pages/products";

import {
  MARKET_PRICES,
  MARKET_PRICES_READ_ON,
  MARKET_QUANTITIES,
  scaleOf,
  shownMarketRows,
  shownRange,
  type MarketPriceRow,
  type MarketQuantity,
} from "./data/market-prices";
import { PRODUCT_LOOKS, SEEDED_PRODUCT_TYPES } from "./data/product-looks";
import css from "./price-reference.module.css";
import { PriceStand } from "./price-stand";
import { PriceTable } from "./price-table";
import { column, focusRing, LandingSection, SectionTitle } from "./section";
import { serif } from "./type";

const whole = new Intl.NumberFormat("vi-VN");
const day = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: "Asia/Ho_Chi_Minh",
});

const PRODUCTS = SEEDED_PRODUCT_TYPES.map(({ code, name }) => ({
  code: code as ProductCode,
  name,
}));
const isCup = (code: string) => PRODUCT_LOOKS[code]?.shape === "CUP";

interface Pair {
  low: number;
  high: number;
}

/**
 * The two figures on their way from the last choice to this one; a choice made meanwhile takes over from there, and
 * after a cell without a price they count on from the last one shown.
 */
function useCounted(goal: Pair | null): Pair | null {
  const [shown, setShown] = useState(goal);
  // Its own pair, never the data's: the tween writes into it.
  const held = useRef<Pair | null>(goal && { low: goal.low, high: goal.high });
  const low = goal?.low;
  const high = goal?.high;
  useEffect(() => {
    if (low === undefined || high === undefined) return;
    const pair = (held.current ??= { low, high });
    const show = () => setShown({ low: Math.round(pair.low), high: Math.round(pair.high) });
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const tween = gsap.to(pair, {
      low,
      high,
      duration: still ? 0 : 0.4,
      ease: "power3.out",
      onUpdate: show,
      onComplete: show,
    });
    return () => {
      tween.kill();
    };
  }, [low, high]);
  return goal && (shown ?? goal);
}

/** One choice out of a few, as the browser's own radio under its words. */
function Choice({
  name,
  checked,
  onPick,
  className,
  children,
}: {
  name: string;
  checked: boolean;
  onPick: () => void;
  className: string;
  children: React.ReactNode;
}) {
  return (
    <label className={className}>
      <input type="radio" name={name} checked={checked} onChange={onPick} className="sr-only" />
      {children}
    </label>
  );
}

/**
 * What a piece costs at other printers, so a buyer can place a quote: one product and one quantity at a time, the range
 * they publish as the one large figure, and the three quantities on one scale. Not this company's prices, and said so.
 * A cell shows only with two sources behind it, else it says that it has none. The whole table and every page read are
 * one click away. With no figure at all the section is absent.
 */
export function PriceReference({ rows = MARKET_PRICES }: { rows?: readonly MarketPriceRow[] }) {
  const priced = useMemo(() => shownMarketRows(rows), [rows]);
  const [code, setCode] = useState<ProductCode>(() => priced[0]?.code ?? "CUP_PAPER_WHITE");
  const [sizes, setSizes] = useState<Partial<Record<ProductCode, string>>>({});
  const [quantity, setQuantity] = useState<MarketQuantity>(1000);
  const [open, setOpen] = useState(false);
  const table = useRef<HTMLDivElement>(null);
  const own = priced.filter((row) => row.code === code);
  const row = own.find((each) => each.size === sizes[code]) ?? own[0];
  const cell = row ? shownRange(row, quantity) : null;
  const shown = useCounted(cell);
  if (priced.length === 0) return null;

  const { name } = PRODUCTS.find((each) => each.code === code)!;
  // Every cup is measured on one scale, so two cups can be compared; a bag costs several times as much.
  const scale = scaleOf(priced.filter((each) => isCup(each.code) === isCup(code)));
  const at = (price: number) => `${(price / scale.end) * 100}%`;
  const readOn = day.format(new Date(MARKET_PRICES_READ_ON));
  const toggle = () => {
    setOpen(!open);
    if (!open) requestAnimationFrame(() => table.current?.scrollIntoView({ block: "start" }));
  };

  return (
    <LandingSection
      id="gia-thi-truong"
      labelledBy="prices-title"
      className="bg-ground-moss text-stock-paper"
    >
      <div className={css.floor} aria-hidden="true" />
      <div className={cn(column, css.scene)}>
        <PriceStand codes={PRODUCTS.map((each) => each.code)} chosen={code} />

        <div className={css.ask}>
          <SectionTitle id="prices-title">Các nhà in khác báo giá bao nhiêu?</SectionTitle>
          <fieldset className={css.products}>
            <legend className="sr-only">Loại hàng</legend>
            {PRODUCTS.map((each) => (
              <Choice
                key={each.code}
                name="gia-loai-hang"
                checked={each.code === code}
                onPick={() => setCode(each.code)}
                className={css.word!}
              >
                {each.name}
              </Choice>
            ))}
          </fieldset>
        </div>

        <div className={css.answer}>
          <p className="sr-only" aria-live="polite">
            {name}
            {row ? ` ${row.size}` : ""}, {whole.format(quantity)} cái:{" "}
            {cell
              ? `${whole.format(cell.low)} đến ${whole.format(cell.high)} đồng mỗi cái`
              : "chưa đủ hai nhà in công bố giá"}
          </p>
          <div className={css.line}>
            {shown ? (
              <p aria-hidden="true" className={cn(serif.className, css.figure)}>
                {whole.format(shown.low)}
                <i> – </i>
                {whole.format(shown.high)}
              </p>
            ) : (
              <p aria-hidden="true" className={cn(serif.className, css.figure, css.none)}>
                Chưa có giá để so
              </p>
            )}
            <div className={css.beside}>
              {own.length > 1 ? (
                <fieldset>
                  <legend className="sr-only">Cỡ</legend>
                  {own.map((each) => (
                    <Choice
                      key={each.size}
                      name="gia-co"
                      checked={each === row}
                      onPick={() => setSizes((held) => ({ ...held, [code]: each.size }))}
                      className={css.word!}
                    >
                      {each.size}
                    </Choice>
                  ))}
                </fieldset>
              ) : null}
              {shown ? <p aria-hidden="true">đồng/cái</p> : null}
            </div>
          </div>
          <p className={css.whose}>
            {cell ? (
              <>
                Giá {isCup(code) ? "ly" : "túi"} {own.length === 1 ? `${row?.size} ` : null}đã in
                của {cell.sources.length} nhà in khác, đọc ngày {readOn}.{" "}
                <strong>Không phải giá của chúng tôi.</strong>
              </>
            ) : (
              "Chúng tôi chỉ ghi khi có ít nhất hai nhà in khác công bố giá cho mức này."
            )}
          </p>
        </div>

        <div className={css.scale}>
          <fieldset className={css.quantities}>
            <legend className="sr-only">Số lượng đặt</legend>
            {MARKET_QUANTITIES.map((each) => {
              const range = row ? shownRange(row, each) : null;
              return (
                <Choice
                  key={each}
                  name="gia-so-luong"
                  checked={each === quantity}
                  onPick={() => setQuantity(each)}
                  className={css.quantity!}
                >
                  <span className={css.count}>{whole.format(each)} cái</span>
                  <span className={css.track} aria-hidden="true">
                    {scale.marks.map((mark) => (
                      <i key={mark} style={{ left: at(mark) }} />
                    ))}
                    <b
                      style={
                        range
                          ? { left: at(range.low), right: `calc(100% - ${at(range.high)})` }
                          : { left: 0, right: "100%", opacity: 0 }
                      }
                    />
                    {range ? null : <em>chưa có</em>}
                  </span>
                </Choice>
              );
            })}
            <span className={css.marks} aria-hidden="true">
              {scale.marks.map((mark) => (
                <span key={mark} style={{ left: at(mark) }}>
                  {whole.format(mark)}
                  {mark === scale.marks.at(-1) ? " đồng" : ""}
                </span>
              ))}
            </span>
          </fieldset>
        </div>

        <div className={css.foot}>
          <p>Giá đơn của bạn do nhân viên Sale báo theo thiết kế và số lượng.</p>
          <button
            type="button"
            aria-expanded={open}
            aria-controls="gia-ca-bang"
            onClick={toggle}
            className={cn(css.more, focusRing)}
          >
            {open ? "Đóng bảng giá" : "Xem cả bảng và các trang đã đọc"}
          </button>
        </div>
      </div>
      <div id="gia-ca-bang" ref={table} hidden={!open} className={css.table}>
        <PriceTable rows={rows} readOn={readOn} />
      </div>
    </LandingSection>
  );
}
