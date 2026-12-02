"use client";

import { QuantityStepper } from "@/components/storefront/quantity-stepper";
import { formatNumber } from "@/lib/format/number";

import type { ReturnableLine } from "../return-form";

/** Tên khách đọc được của một dòng: sản phẩm và biến thể khi BE biết SKU, không thì mã SKU. */
export function returnLineTitle(line: Pick<ReturnableLine, "productName" | "variantName" | "sku">) {
  return line.productName ?? line.variantName ?? line.sku;
}

/**
 * Một dòng đơn của lần giao đã chọn: đã giao bao nhiêu, còn trả được bao nhiêu (BE
 * `returnableQuantity`, đơn vị cái) và số muốn trả. Dòng không còn trả được thì khoá.
 */
export function ReturnLineRow({
  line,
  value,
  onChange,
  error,
  disabled,
}: {
  line: ReturnableLine;
  value: number;
  onChange: (value: number) => void;
  error: string | undefined;
  disabled?: boolean | undefined;
}) {
  const blocked = line.open || line.max === 0;
  const title = returnLineTitle(line);
  const variant = line.productName && line.variantName ? line.variantName : null;
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
      <div className="min-w-0 space-y-0.5">
        <p
          className={`text-ink-primary text-sm font-semibold${title === line.sku ? " font-mono" : ""}`}
        >
          {title}
        </p>
        {title !== line.sku || line.printed ? (
          <p className="text-ink-tertiary text-xs">
            {variant ? `${variant} · ` : ""}
            {title !== line.sku ? <span className="font-mono">{line.sku}</span> : null}
            {line.printed ? `${title !== line.sku ? " · " : ""}In theo thiết kế` : ""}
          </p>
        ) : null}
        <p className="text-ink-tertiary text-xs tabular-nums">
          Đã giao {formatNumber(line.delivered)} cái
          {line.unitsPerCarton ? ` (${formatNumber(line.unitsPerCarton)} cái/thùng)` : ""}
          {" · "}
          Còn trả được {formatNumber(line.max)} cái
          {line.claimed > 0 ? ` · ${formatNumber(line.claimed)} cái đã yêu cầu trả` : ""}
        </p>
        {line.open ? (
          <p className="text-warning text-xs">Đang có yêu cầu trả hàng khác chưa xong.</p>
        ) : null}
        {error ? (
          <p role="alert" className="text-danger text-xs">
            {error}
          </p>
        ) : null}
      </div>
      {blocked ? (
        <span className="text-ink-tertiary text-sm">Không trả thêm được</span>
      ) : (
        <fieldset disabled={disabled} className="contents">
          <QuantityStepper
            value={value}
            min={0}
            max={line.max}
            onChange={onChange}
            label={`Số lượng trả ${title} (${line.sku})`}
          />
        </fieldset>
      )}
    </li>
  );
}
