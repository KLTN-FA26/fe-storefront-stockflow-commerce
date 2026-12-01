"use client";

import { useEffect, useRef } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import { QUOTE_OTHER_ADDRESS_HINT } from "@/lib/domain/quote-delivery-address";
import { previewAcceptance, type QuotePreview } from "@/lib/domain/quote-pricing";
import { UNSELLABLE_QUOTE_NOTICE } from "@/lib/domain/quote-purchasability";
import { formatNumber } from "@/lib/format/number";
import { cn } from "@/lib/cn";

import { AcceptDeliveryAddress } from "@/components/storefront/delivery-address";
import { LineGoods } from "@/components/storefront/line-goods";
import { PriceTierList } from "@/components/storefront/price-tier-list";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import type { QuoteCardLine } from "../../card-payloads";
import type { QuotePricing } from "../../types";
import { CardDialog } from "./card-dialog";
import { cardMoney } from "./card-frame";

const acceptFormSchema = z.object({
  lines: z.array(
    z.object({
      cartons: z
        .number({ error: "Vui lòng nhập số thùng." })
        .int("Số thùng phải là số nguyên.")
        .min(1, "Số thùng tối thiểu là 1."),
    }),
  ),
});
type AcceptForm = z.infer<typeof acceptFormSchema>;

interface AcceptDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The lines priced by the carton: those whose cartons the customer chooses. */
  lines: QuoteCardLine[];
  pending: boolean;
  error: string | null;
  /** `lineNo` the BE refused (QUOTE_BELOW_MOQ `details.lineNo`). */
  badLine: number | null;
  /** MOQ, tiers, tax and fees from `GET /quotes/{id}`; undefined while loading or when it failed. */
  pricing: QuotePricing | undefined;
  pricingFailed: boolean;
  /** A line can no longer be bought (WF-02 FE-1): accepting is blocked, the dialog says why. */
  unsellable?: boolean | undefined;
  currency?: string | null | undefined;
  onAccept: (cartons: Record<string, number>) => void;
}

const cartonsOf = (lines: readonly QuoteCardLine[], values: AcceptForm["lines"] | undefined) =>
  Object.fromEntries(lines.map((line, i) => [line.id, values?.[i]?.cartons ?? Number.NaN]));

/**
 * ACCEPT: cartons per line, the proposal by default (16 §4.3 step 7, plan B.2 C10), with the same price tiers, live
 * MOQ, tier price, line total and total with tax as the quote page (F-03.1: below the MOQ is refused here first; the
 * BE refuses it too). The figures are a preview: the BE's are the official ones. Accepting waits for the pricing to
 * load (SF-UX-21); if it cannot be read, the customer is told and may still accept (the BE checks the MOQ).
 * The delivery address the fee was priced for comes with the pricing: accepting confirms it (VC-8); another
 * address is the card's "Yêu cầu sửa".
 */
export function AcceptQuoteDialog({
  open,
  onOpenChange,
  lines,
  pending,
  error,
  badLine,
  pricing,
  pricingFailed,
  unsellable = false,
  currency,
  onAccept,
}: AcceptDialogProps) {
  const defaults = { lines: lines.map((line) => ({ cartons: line.cartons ?? 1 })) };
  const { control, register, handleSubmit, reset, setError, formState } = useForm<AcceptForm>({
    resolver: zodResolver(acceptFormSchema),
    defaultValues: defaults,
  });
  const chosen = useWatch({ control, name: "lines" });
  // Start from the proposal each time the dialog opens, not on every render: the thread polls,
  // and a refreshed card brings new `lines` that would wipe what the customer is typing.
  const wasOpen = useRef(false);
  useEffect(() => {
    if (open && !wasOpen.current) {
      reset({ lines: lines.map((line) => ({ cartons: line.cartons ?? 1 })) });
    }
    wasOpen.current = open;
  }, [open, lines, reset]);

  const preview: QuotePreview | null = pricing
    ? previewAcceptance(pricing, cartonsOf(lines, chosen))
    : null;
  const previewOf = (lineId: string) => preview?.lines.find((entry) => entry.lineId === lineId);

  const submit = handleSubmit((values) => {
    if (pricing) {
      const checked = previewAcceptance(pricing, cartonsOf(lines, values.lines));
      let belowMoq = false;
      lines.forEach((line, i) => {
        const entry = checked.lines.find((candidate) => candidate.lineId === line.id);
        if (!entry?.belowMoq || entry.moq == null) return;
        belowMoq = true;
        setError(`lines.${i}.cartons`, {
          type: "moq",
          message: `Dòng ${line.lineNo}: số thùng tối thiểu là ${formatNumber(entry.moq)} thùng.`,
        });
      });
      if (belowMoq) return;
    }
    onAccept(Object.fromEntries(lines.map((line, i) => [line.id, values.lines[i]?.cartons ?? 1])));
  });
  const money = (amount: number | null | undefined) =>
    amount == null ? "—" : cardMoney(amount, currency);

  return (
    <CardDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Chấp nhận báo giá"
      description="Kiểm tra số thùng từng dòng. Số thùng phải đạt mức tối thiểu của sản phẩm; đơn giá theo bậc số lượng do hệ thống tính lại."
      confirm="Chấp nhận báo giá"
      pending={pending}
      confirmDisabled={unsellable || (!pricing && !pricingFailed)}
      error={error}
      onSubmit={submit}
    >
      {unsellable ? (
        <p role="alert" className="text-warning-ink text-sm">
          {UNSELLABLE_QUOTE_NOTICE}
        </p>
      ) : null}
      {lines.map((line, i) => {
        const fieldError = formState.errors.lines?.[i]?.cartons?.message;
        const refused = badLine === line.lineNo;
        const cartons = chosen?.[i]?.cartons;
        const units =
          line.unitsPerCarton && Number.isFinite(cartons)
            ? (cartons ?? 0) * line.unitsPerCarton
            : null;
        const id = `accept-line-${line.id}`;
        const linePreview = previewOf(line.id);
        const priced = pricing?.lines.find((candidate) => candidate.id === line.id);
        const tiers = priced?.tiers;
        return (
          <div
            key={line.id}
            data-refused={refused || undefined}
            className={cn(
              "space-y-1.5 rounded-[var(--r-md)] border p-3",
              refused ? "border-danger bg-danger/5" : "border-border-default",
            )}
          >
            {/* The design's name and picture once the pricing is read, as on the quote page; the SKU until then. */}
            <LineGoods
              prefix={`Dòng ${line.lineNo} · `}
              sku={line.sku}
              designName={priced?.designName}
              previewUrl={priced?.previewUrl}
              unitsPerCarton={line.unitsPerCarton ?? priced?.unitsPerCarton}
            />
            <Label htmlFor={id} className="text-ink-secondary text-xs">
              Số thùng (Dòng {line.lineNo})
            </Label>
            <div className="flex items-center gap-2">
              <Input
                id={id}
                type="number"
                inputMode="numeric"
                min={1}
                step={1}
                className="min-h-11 w-28 tabular-nums"
                aria-invalid={fieldError || refused ? true : undefined}
                aria-describedby={fieldError ? `${id}-error` : undefined}
                {...register(`lines.${i}.cartons`, { valueAsNumber: true })}
              />
              <span className="text-ink-secondary text-sm tabular-nums">
                thùng{units !== null ? ` = ${formatNumber(units)} cái` : ""}
              </span>
            </div>
            {tiers ? <PriceTierList tiers={tiers} applied={linePreview?.tier ?? null} /> : null}
            {linePreview ? (
              <dl className="text-ink-secondary grid grid-cols-2 gap-x-3 gap-y-0.5 text-sm tabular-nums">
                <dt>Số thùng tối thiểu</dt>
                <dd className="text-ink-primary text-right">
                  {linePreview.moq == null ? "—" : `${formatNumber(linePreview.moq)} thùng`}
                </dd>
                <dt>Đơn giá / cái</dt>
                <dd className="text-ink-primary text-right">{money(linePreview.unitPrice)}</dd>
                <dt>Thành tiền</dt>
                <dd className="text-ink-primary text-right font-medium">
                  {money(linePreview.lineTotal)}
                </dd>
              </dl>
            ) : null}
            {fieldError ? (
              <p id={`${id}-error`} role="alert" className="text-danger text-sm">
                {fieldError}
              </p>
            ) : null}
          </div>
        );
      })}
      {pricing?.deliveryAddress ? (
        <AcceptDeliveryAddress address={pricing.deliveryAddress}>
          <p className="text-ink-secondary text-sm">{QUOTE_OTHER_ADDRESS_HINT}</p>
        </AcceptDeliveryAddress>
      ) : null}
      {preview ? (
        <dl className="border-border-default space-y-1 border-t pt-3 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-ink-secondary">Tiền hàng</dt>
            <dd className="text-ink-primary tabular-nums">{money(preview.subtotal)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-ink-secondary">Phí</dt>
            <dd className="text-ink-primary tabular-nums">{money(preview.fees)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-ink-secondary">Thuế VAT</dt>
            <dd className="text-ink-primary tabular-nums">{money(preview.tax)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-ink-primary font-semibold">Tổng có VAT (tạm tính)</dt>
            <dd className="text-ink-primary font-semibold tabular-nums">{money(preview.total)}</dd>
          </div>
        </dl>
      ) : (
        <p className="text-ink-secondary text-sm" role="status">
          {pricingFailed
            ? "Chưa tải được số thùng tối thiểu và giá tạm tính. Hệ thống vẫn kiểm số thùng tối thiểu khi bạn chấp nhận."
            : "Đang tải số thùng tối thiểu và giá tạm tính…"}
        </p>
      )}
    </CardDialog>
  );
}
