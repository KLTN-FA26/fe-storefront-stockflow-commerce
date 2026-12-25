"use client";

import { QuantityStepper } from "@/components/storefront/quantity-stepper";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format/number";

import { choiceUnit, piecesPerChoice, type ReturnableLine } from "../return-form";

/** Tên khách đọc được của một dòng: sản phẩm và biến thể khi BE biết SKU, không thì mã SKU. */
export function returnLineTitle(line: Pick<ReturnableLine, "productName" | "variantName" | "sku">) {
  return line.productName ?? line.variantName ?? line.sku;
}

/** "3 thùng" cho dòng đặt theo thùng khi số cái chia hết, không thì "2.400 cái". */
function amount(line: Pick<ReturnableLine, "unitsPerCarton">, pieces: number) {
  const per = piecesPerChoice(line);
  return per > 1 && pieces % per === 0
    ? `${formatNumber(pieces / per)} thùng`
    : `${formatNumber(pieces)} cái`;
}

/**
 * Một dòng đơn của lần giao đã chọn: đã giao bao nhiêu, còn trả được bao nhiêu (BE
 * `returnableQuantity`, đơn vị cái) và số muốn trả — theo thùng nguyên khi dòng đặt theo thùng.
 * Dòng không còn trả được thì khóa; phần lẻ không đủ thùng thì hướng khách chat với Sale.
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
  const blocked = line.open || line.choosable === 0;
  const unit = choiceUnit(line);
  const per = piecesPerChoice(line);
  const title = returnLineTitle(line);
  const variant = line.productName && line.variantName ? line.variantName : null;
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
      <div className="min-w-0 space-y-0.5">
        <p
          className={cn(
            "text-ink-primary text-sm font-semibold",
            title === line.sku && "font-mono",
          )}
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
          Đã giao {amount(line, line.delivered)}
          {per > 1 ? ` (${formatNumber(per)} cái/thùng)` : ""}
          {" · "}
          Còn trả được {formatNumber(line.choosable)} {unit}
          {line.claimed > 0 ? ` · ${amount(line, line.claimed)} đã yêu cầu trả` : ""}
        </p>
        {line.leftover > 0 && !line.open ? (
          <p className="text-ink-tertiary text-xs tabular-nums">
            Còn {formatNumber(line.leftover)} cái lẻ không đủ thùng — chat với Sale để trả phần này.
          </p>
        ) : null}
        {line.open ? (
          <p className="text-warning-ink text-xs">Đang có yêu cầu trả hàng khác chưa xong.</p>
        ) : null}
        {error ? (
          <p role="alert" className="text-danger-ink text-xs">
            {error}
          </p>
        ) : null}
      </div>
      {blocked ? (
        <span className="text-ink-tertiary text-sm">Không trả thêm được</span>
      ) : (
        <fieldset disabled={disabled} className="flex flex-col items-end gap-1">
          <QuantityStepper
            value={value}
            min={0}
            max={line.choosable}
            onChange={onChange}
            label={`Số ${unit} trả ${title} (${line.sku})`}
          />
          {per > 1 ? (
            <span className="text-ink-tertiary text-xs tabular-nums">
              = {formatNumber(value * per)} cái
            </span>
          ) : null}
        </fieldset>
      )}
    </li>
  );
}
