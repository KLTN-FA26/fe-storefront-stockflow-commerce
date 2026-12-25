"use client";

import { X } from "lucide-react";
import { Fragment } from "react";

import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { onTone } from "@/constants/tones";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format/date";
import { formatNumber } from "@/lib/format/number";

import {
  formatRange,
  MARKET_PRICES,
  MARKET_PRICES_READ_ON,
  type MarketPriceRow,
  rangeOf,
  rowsOf,
} from "../data/market-prices";
import { SEEDED_PRODUCT_TYPES } from "../data/product-looks";
import { QUANTITIES, type Quantity } from "../data/quantities";
import css from "./price-list.module.css";

const NONE = "Chưa đủ dữ liệu";
/** What the ranges alone do not say of the figures they stand on. */
const MARKET_NOTES = MARKET_PRICES.flatMap(({ product, note }) =>
  note ? `${product}: ${note}` : [],
).join(" ");
const hostOf = (url: string) => new URL(url).host.replace(/^www\./, "");

/** The price that was open when the list was asked for: it stands on the visitor's own ink there. */
interface Open {
  code: string;
  size: string | undefined;
  quantity: Quantity;
}

/** Every price of the market at once, on a sheet of paper over the page, and the pages they were read on. */
export function PriceList(open: Open) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button type="button" className="text-support">
          <span className="m-underline">Xem cả bảng</span>
        </button>
      </DialogTrigger>
      <DialogContent
        showCloseButton={false}
        {...onTone("paper")}
        className={cn("bg-bg-surface text-ink-primary", css.list)}
      >
        <DialogTitle className={css.title}>Giá thị trường</DialogTitle>
        <DialogClose aria-label="Đóng bảng giá" className={css.close}>
          <X aria-hidden />
        </DialogClose>
        <DialogDescription className="text-ink-primary">
          Đồng mỗi cái; ly in 1 màu, túi đã in. Do các đơn vị khác công bố trên trang của họ, đọc
          ngày {formatDate(MARKET_PRICES_READ_ON)}, chưa phải giá của chúng tôi.
        </DialogDescription>
        <table>
          <thead className="text-support">
            <tr>
              <th scope="col" className={css.name}>
                Sản phẩm
              </th>
              <th scope="col">Kích cỡ</th>
              {QUANTITIES.map((each) => (
                <th key={each} scope="col" className={css.figure}>
                  {formatNumber(each)} cái
                </th>
              ))}
              <th scope="col">Nguồn</th>
            </tr>
          </thead>
          {SEEDED_PRODUCT_TYPES.map(({ code, name }) => (
            <tbody key={code}>
              <Rows name={name} rows={rowsOf(code)} open={open} />
            </tbody>
          ))}
        </table>
        <p>Thuế GTGT: tùy nguồn, phần lớn không ghi. {MARKET_NOTES}</p>
      </DialogContent>
    </Dialog>
  );
}

/** A product: a row for each of its sizes, and the pages all of them stand on. */
function Rows({ name, rows, open }: { name: string; rows: MarketPriceRow[]; open: Open }) {
  if (!rows.length)
    return (
      <tr>
        <th scope="row" className={css.name}>
          {name}
        </th>
        <td colSpan={QUANTITIES.length + 2} className="text-support">
          {NONE}
        </td>
      </tr>
    );
  return rows.map((row, index) => (
    <tr key={row.size}>
      {index === 0 ? (
        <th scope="rowgroup" rowSpan={rows.length} className={css.name}>
          {name}
        </th>
      ) : null}
      <th scope="row">{row.size}</th>
      {QUANTITIES.map((each) => {
        const range = rangeOf(row, each);
        const here = row.code === open.code && row.size === open.size && each === open.quantity;
        return (
          <td
            key={each}
            data-here={here || undefined}
            className={cn(css.figure, !range && "text-support")}
          >
            {range ? formatRange(range) : NONE}
          </td>
        );
      })}
      {index === 0 ? (
        <td rowSpan={rows.length} className={cn(css.pages, "text-support")}>
          {row.pages.map(({ url }, at) => (
            <Fragment key={url}>
              {at ? ", " : null}
              <a href={url} target="_blank" rel="nofollow noopener noreferrer">
                {hostOf(url)}
              </a>
            </Fragment>
          ))}
        </td>
      ) : null}
    </tr>
  ));
}
