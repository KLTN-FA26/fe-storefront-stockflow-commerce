import { GoodsTable } from "@/components/storefront/desk/goods-table";
import { PaperHead } from "@/components/storefront/desk/paper";
import { QuoteBatchAmounts } from "@/components/storefront/quote-batch-amounts";
import { PlateKeepLine } from "@/lib/customer-skus";
import { goodsName } from "@/lib/domain/goods-name";
import { cartonSurchargeLineText } from "@/lib/domain/quote-fees";
import { isUnsellable, UNSELLABLE_LINE_TAG } from "@/lib/domain/quote-purchasability";
import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";

import { goodsOfQuote, shownLine } from "../selectors";
import { lineChange, type LineChange } from "../supplement";
import { QuoteFees } from "./quote-fee-list";
import { ratePercent } from "./quote-rate";

import type { Quote, QuoteLine } from "../types";
import type { GoodsRow } from "@/components/storefront/desk/goods-table";
import type { ReactNode } from "react";

const money = (amount: number | null | undefined) => (amount == null ? "—" : formatMoney(amount));

/** What stood on the order before, told apart by more than its line to those who hear the page. */
const Before = ({ children }: { children: ReactNode }) => (
  <s className="text-ink-secondary font-normal whitespace-nowrap">
    <span className="sr-only">Trước đó </span>
    {children}
  </s>
);

/** What the order had of the goods a supplement takes out: their code is all the BE sends with it. */
type Known = Pick<QuoteLine, "sku" | "designName" | "productName" | "variantName" | "previewUrl">;

/** Goods the order had and will not have any more. */
function removedRow(removal: Quote["removals"][number], known: Known | undefined): GoodsRow {
  const name = known && goodsName(known);
  return {
    key: removal.orderLineId,
    said: [known?.designName, known?.productName, known?.variantName, removal.sku],
    src: known?.previewUrl,
    name: name ?? removal.sku,
    faded: true,
    about: (
      <>
        <p className="text-danger-ink font-semibold">Bỏ khỏi đơn</p>
        {name ? <p className="text-ink-secondary break-words">{removal.sku}</p> : null}
        {removal.plateFeeRemoved ? <p>Phí khuôn của mã này bỏ theo.</p> : null}
      </>
    ),
    quantity: { value: <Before>{formatNumber(removal.cartonsBefore)} thùng</Before> },
    price: {
      value:
        removal.unitPriceBefore == null ? (
          "—"
        ) : (
          <Before>{money(removal.unitPriceBefore)}/cái</Before>
        ),
    },
    total: { value: "—" },
  };
}

function rowOf(
  line: QuoteLine,
  markUnsellable: boolean,
  change: LineChange | null = null,
): GoodsRow {
  const { cartons, units, unitPrice, lineTotal } = shownLine(line);
  const name = goodsName(line);
  const surcharge = cartonSurchargeLineText(line, formatMoney);
  const pieces = `${formatNumber(units)} cái`;
  const rate = ratePercent(line.taxRate);
  const was = (before: number | null | undefined, now: number | null | undefined) =>
    before != null && before !== now ? before : null;
  const cartonsBefore = was(change?.cartonsBefore, cartons);
  const priceBefore = was(change?.unitPriceBefore, unitPrice);
  return {
    key: line.id,
    said: [line.designName, line.productName, line.variantName, line.sku],
    src: line.previewUrl,
    name: name ?? line.sku,
    about: (
      <>
        {change?.change === "ADD" ? (
          <p className="text-positive-ink font-semibold">Thêm mới</p>
        ) : change?.change === "UNKNOWN" ? (
          <p className="text-ink-secondary">Thay đổi</p>
        ) : null}
        {name ? (
          <p className="text-ink-secondary break-words tabular-nums">
            {line.sku}
            {line.unitsPerCarton ? ` · ${formatNumber(line.unitsPerCarton)} cái/thùng` : null}
          </p>
        ) : null}
        {/* The SKU can no longer be bought (WF-02 FE-1, 01 BR-04). */}
        {markUnsellable && isUnsellable(line.purchasability) ? (
          <p className="text-danger-ink font-semibold">{UNSELLABLE_LINE_TAG}</p>
        ) : null}
        {surcharge ? <p className="tabular-nums">{surcharge}</p> : null}
        <PlateKeepLine sku={line.sku} />
      </>
    ),
    quantity:
      cartons == null
        ? { value: pieces }
        : {
            value: (
              <>
                {cartonsBefore === null ? null : (
                  <span className="block">
                    <Before>{formatNumber(cartonsBefore)} thùng</Before>
                  </span>
                )}
                {formatNumber(cartons)} thùng
              </>
            ),
            note: pieces,
          },
    price: {
      value: (
        <>
          {priceBefore === null ? null : (
            <span className="block">
              <Before>{money(priceBefore)}</Before>
            </span>
          )}
          {unitPrice == null ? "—" : `${money(unitPrice)}/cái`}
        </>
      ),
      note:
        unitPrice != null && line.unitsPerCarton
          ? `${money(unitPrice * line.unitsPerCarton)}/thùng`
          : null,
    },
    total: { value: money(lineTotal), note: rate ? `chưa thuế GTGT ${rate}` : null },
  };
}

/**
 * The quote's lines and fees, read only (accepted figures once accepted, proposed before), then what each
 * delivery batch comes to, indicative (HOP-DONG-API 18/12 §6.7). One price per line: the price tiers are gone.
 * A supplementary quote is the order as it will be, each line with what it was before where that moved, and then what is
 * taken out (flow audit 2026-12-03 §6.7); `ordered` are the goods of the quote it adds to, which know those by name.
 * `markUnsellable` tags a line that can no longer be bought — only while the quote is still
 * open, since an accepted or converted quote's lines are past that question.
 */
export function QuoteLinesCard({
  quote,
  ordered = [],
  markUnsellable = false,
}: {
  quote: Pick<Quote, "lines" | "fees" | "batchAmounts" | "supplement" | "removals">;
  ordered?: readonly Known[] | undefined;
  markUnsellable?: boolean;
}) {
  return (
    <section className="space-y-7" aria-labelledby="quote-lines-heading">
      <PaperHead id="quote-lines-heading" title="Sản phẩm" number={goodsOfQuote(quote)} />
      <GoodsTable
        label="Các mặt hàng"
        rows={[
          ...quote.lines.map((line) => rowOf(line, markUnsellable, lineChange(quote, line))),
          ...quote.removals.map((removal) =>
            removedRow(
              removal,
              ordered.find(({ sku }) => sku === removal.sku),
            ),
          ),
        ]}
      />
      <QuoteFees fees={quote.fees} lines={quote.lines} />
      <QuoteBatchAmounts rows={quote.batchAmounts} money={formatMoney} />
    </section>
  );
}
