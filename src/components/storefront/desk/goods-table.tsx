import { cn } from "@/lib/cn";

import { GoodsPicture } from "./goods-picture";

import type { ReactNode } from "react";

interface Cell {
  value: ReactNode;
  note?: ReactNode;
}

export interface GoodsRow {
  key: string;
  said: readonly (string | null | undefined)[];
  src?: string | null | undefined;
  name: string;
  /** Under the name: its code, how it is printed, what is to be known of it. */
  about?: ReactNode;
  quantity: Cell;
  price: Cell;
  total: Cell;
  /** Taken off the order: still told, but paler than what is on it. */
  faded?: boolean;
}

const COLUMNS = [
  { id: "quantity", label: "Số lượng" },
  { id: "price", label: "Đơn giá" },
  { id: "total", label: "Thành tiền" },
] as const;

const grid =
  "grid grid-cols-[6rem_repeat(3,minmax(0,1fr))] gap-x-5 @4xl:grid-cols-[6rem_minmax(0,1fr)_7.5rem_9.5rem_10rem] @4xl:gap-x-6";

const field = "h-24 rounded-[var(--r-sm)]";

function Picture({ said, src, name }: Pick<GoodsRow, "said" | "src" | "name">) {
  const picture = (
    <GoodsPicture said={said} src={src} sizes="96px" className={cn(field, "w-24 shrink-0")} />
  );
  if (!src) return picture;
  return (
    <a
      href={src}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Xem ảnh thiết kế ${name} (mở tab mới)`}
      className="m-press block w-24 cursor-zoom-in rounded-[var(--r-sm)]"
    >
      {picture}
    </a>
  );
}

/**
 * The goods of a quote or an order with what they cost, before tax: three figures under each other down the page, as on
 * a printed quotation. Where the page is narrow they stand under the name, each with its own label.
 */
export function GoodsTable({ rows, label }: { rows: readonly GoodsRow[]; label: string }) {
  return (
    <div className="@container">
      <div
        aria-hidden="true"
        className={cn(grid, "text-note text-ink-secondary hidden pb-2 @4xl:grid")}
      >
        <span className="col-span-2">Mặt hàng</span>
        {COLUMNS.map((column) => (
          <span key={column.id} className="text-right">
            {column.label}
          </span>
        ))}
      </div>
      <ul
        aria-label={label}
        className="border-border-default divide-border-default divide-y border-y"
      >
        {rows.map((row) => (
          <li
            key={row.key}
            className={cn(
              grid,
              "items-start gap-y-4 py-5",
              row.faded && "text-ink-secondary [&_img]:opacity-60",
            )}
          >
            <div className="row-span-2 @4xl:row-span-1">
              <Picture said={row.said} src={row.src} name={row.name} />
            </div>
            <div className="text-note col-span-3 min-w-0 text-pretty @4xl:col-span-1">
              <p className="text-support font-semibold break-words">{row.name}</p>
              {row.about}
            </div>
            {COLUMNS.map((column) => (
              <div
                key={column.id}
                className="text-note min-w-0 tabular-nums last:text-right @4xl:text-right"
              >
                <span className="text-ink-secondary block @4xl:sr-only">{column.label}</span>{" "}
                <span
                  className={cn("text-support block", column.id !== "price" && "font-semibold")}
                >
                  {row[column.id].value}
                </span>{" "}
                {row[column.id].note ? (
                  <span className="text-ink-secondary block">{row[column.id].note}</span>
                ) : null}
              </div>
            ))}
          </li>
        ))}
      </ul>
    </div>
  );
}
