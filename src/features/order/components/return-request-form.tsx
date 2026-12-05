"use client";

import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { Alert } from "@/components/shared";
import { EvidenceUploader } from "@/components/storefront/evidence-uploader";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import {
  RETURN_DESCRIPTION_MAX,
  RETURN_PHOTO_MAX_COUNT,
  RETURN_PHOTO_TYPES,
  RETURN_REASON_LABEL,
  describeEvidenceRefusal,
  type ReturnableShipment,
} from "@/lib/returns";

import {
  RETURN_REASON_HELP,
  allowedReturnReasons,
  printedChosen as hasPrintedChosen,
  quantitiesFor,
  returnFormSchema,
  type ReturnFormInput,
  type ReturnFormValues,
  type ReturnableLine,
} from "../return-form";
import { ReturnLineRow } from "./return-line-row";
import { ReturnShipmentPicker } from "./return-shipment-picker";

const CARD =
  "rounded-[var(--r-lg)] border border-border-default bg-bg-surface p-[var(--card-pad)] shadow-[var(--card-shadow)] space-y-4";
const HEADING = "font-display text-ink-primary text-base font-semibold";

/** A stable key per picked file, so a preview survives the removal of another one. */
const fileKeys = new WeakMap<File, string>();
let fileSequence = 0;
function keyOf(file: File): string {
  let key = fileKeys.get(file);
  if (!key) {
    key = `photo-${++fileSequence}`;
    fileKeys.set(file, key);
  }
  return key;
}

interface ReturnRequestFormProps {
  /** What is left to return of each line, for the delivery chosen (undefined: none chosen yet). */
  linesOf: (shipmentId: string | undefined) => readonly ReturnableLine[];
  /** The delivered shipments (WF-05 TH-1); empty for an order returned as a whole. */
  shipments: readonly ReturnableShipment[];
  /** Delivered in several shipments: the customer names the one the goods came on. */
  needsChoice: boolean;
  defaultShipmentId: string | undefined;
  pending: boolean;
  /** Why the last attempt failed (Vietnamese, by BE code). */
  error: string | undefined;
  onSubmit: (values: ReturnFormValues) => void;
}

/** Chọn hàng, lý do, mô tả và ảnh cho một yêu cầu trả hàng (kltn-docs 17 §4.10 bước 37–38). */
export function ReturnRequestForm({
  linesOf,
  shipments,
  needsChoice,
  defaultShipmentId,
  pending,
  error,
  onSubmit,
}: ReturnRequestFormProps) {
  const {
    control,
    register,
    handleSubmit,
    getValues,
    setValue,
    resetField,
    formState: { errors },
  } = useForm<ReturnFormInput, unknown, ReturnFormValues>({
    // The resolver is read on every render, so it follows the shipment chosen below.
    resolver: (values, context, options) => zodResolver(schema)(values, context, options),
    defaultValues: {
      shipmentId: defaultShipmentId,
      quantities: quantitiesFor(linesOf(defaultShipmentId)),
      description: "",
      photos: [],
    },
  });
  const reasonCode = useWatch({ control, name: "reasonCode" });
  const description = useWatch({ control, name: "description" }) ?? "";
  const quantities = useWatch({ control, name: "quantities" });
  const shipmentId: string | undefined = useWatch({ control, name: "shipmentId" });
  // The React Compiler memoizes these; the annotations break the type cycle with the resolver.
  const lines: readonly ReturnableLine[] = linesOf(shipmentId);
  const schema: ReturnType<typeof returnFormSchema> = returnFormSchema(lines, {
    shipments,
    needsChoice,
  });
  // BR-RMA-002: once a printed line is chosen, only the named faults are offered (no "Khác").
  const reasons = allowedReturnReasons(lines, quantities);
  const printedChosen = hasPrintedChosen(lines, quantities);
  const choosing = needsChoice && !shipmentId;
  // BE sends what the chosen delivery carried: the limits are that delivery's own.
  const perShipment = shipments.some(
    (shipment) => (shipment.shipmentId ?? "") === (shipmentId ?? "") && shipment.lines,
  );
  // Another delivery offers other lines and other limits: keep what still fits, drop the rest.
  const refitQuantities = (next: string) =>
    setValue("quantities", quantitiesFor(linesOf(next), getValues("quantities")));
  // A reason the chosen goods no longer allow is cleared rather than left selected but hidden.
  const dropDisallowedReason = (next: Record<string, number | undefined>) => {
    const current = getValues("reasonCode");
    if (current && !allowedReturnReasons(lines, next).includes(current)) resetField("reasonCode");
  };
  // Step numbers shift by one when the delivery is chosen first.
  const step = (n: number) => (needsChoice ? n + 1 : n);
  // `quantities` holds both its own message (nothing chosen) and one per line id. The resolver
  // files the own message under `root` when a line id starts with a digit (it reads that as an
  // array index), so both places are read.
  const quantityErrors = errors.quantities as
    ({ message?: string } & Record<string, { message?: string } | undefined>) | undefined;
  const nothingChosen = quantityErrors?.message ?? quantityErrors?.root?.message;

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
      {needsChoice ? (
        <section className={CARD} aria-labelledby="return-shipment-heading">
          <h2 id="return-shipment-heading" className={HEADING}>
            1. Lần giao có hàng muốn trả
          </h2>
          <p className="text-ink-secondary text-sm">
            Đơn được giao làm nhiều lần. Mỗi yêu cầu trả hàng dành cho một lần giao; hạn đổi / trả
            tính từ ngày giao của lần đó.
          </p>
          <Controller
            control={control}
            name="shipmentId"
            render={({ field }) => (
              <ReturnShipmentPicker
                shipments={shipments}
                value={field.value}
                onChange={(next) => {
                  field.onChange(next);
                  refitQuantities(next);
                  dropDisallowedReason(getValues("quantities"));
                }}
                error={errors.shipmentId?.message}
                disabled={pending}
              />
            )}
          />
        </section>
      ) : null}
      <section className={CARD} aria-labelledby="return-lines-heading">
        <h2 id="return-lines-heading" className={HEADING}>
          {step(1)}. Sản phẩm muốn trả
        </h2>
        {choosing ? (
          <p className="text-ink-secondary text-sm">Chọn lần giao ở trên để chọn sản phẩm.</p>
        ) : (
          <ul className="divide-border-default divide-y">
            {lines.map((line) => (
              <Controller
                key={line.lineId}
                control={control}
                name={`quantities.${line.lineId}`}
                render={({ field }) => (
                  <ReturnLineRow
                    line={line}
                    value={field.value ?? 0}
                    onChange={(next) => {
                      field.onChange(next);
                      dropDisallowedReason({ ...getValues("quantities"), [line.lineId]: next });
                    }}
                    error={quantityErrors?.[line.lineId]?.message}
                    disabled={pending}
                  />
                )}
              />
            ))}
          </ul>
        )}
        {!choosing && perShipment ? (
          <p className="text-ink-tertiary text-xs">
            Số lượng tối đa tính theo lần giao đã chọn: số hàng lần giao đó mang tới, trừ phần đã
            yêu cầu trả.
          </p>
        ) : needsChoice && !choosing ? (
          <p className="text-ink-tertiary text-xs">
            Chỉ trả số hàng đã nhận trong lần giao đã chọn.
          </p>
        ) : null}
        {!choosing && lines.some((line) => (line.unitsPerCarton ?? 0) > 0) ? (
          <p className="text-ink-tertiary text-xs">
            Hàng trả theo thùng nguyên, như khi giao: kho nhận lại từng thùng theo mã trên nhãn.
          </p>
        ) : null}
        {typeof nothingChosen === "string" ? (
          <p role="alert" className="text-danger text-sm">
            {nothingChosen}
          </p>
        ) : null}
      </section>

      <section className={CARD} aria-labelledby="return-reason-heading">
        <h2 id="return-reason-heading" className={HEADING}>
          {step(2)}. Lý do và mô tả
        </h2>
        <Controller
          control={control}
          name="reasonCode"
          render={({ field }) => (
            <RadioGroup
              value={field.value ?? ""}
              onValueChange={field.onChange}
              aria-label="Lý do trả hàng"
              className="gap-1"
              disabled={pending}
            >
              {reasons.map((reason) => (
                <Label
                  key={reason}
                  htmlFor={`return-reason-${reason}`}
                  className="flex min-h-11 cursor-pointer items-start gap-3 py-1 text-sm font-normal"
                >
                  <RadioGroupItem
                    id={`return-reason-${reason}`}
                    value={reason}
                    className="mt-0.5"
                  />
                  <span>
                    <span className="text-ink-primary block">{RETURN_REASON_LABEL[reason]}</span>
                    <span className="text-ink-tertiary block text-xs">
                      {RETURN_REASON_HELP[reason]}
                    </span>
                  </span>
                </Label>
              ))}
            </RadioGroup>
          )}
        />
        {printedChosen ? (
          <p className="text-ink-tertiary text-xs">
            Hàng in theo thiết kế của bạn chỉ nhận trả khi có lỗi cụ thể, nên không có lựa chọn
            &ldquo;Khác&rdquo;.
          </p>
        ) : null}
        {errors.reasonCode?.message ? (
          <p role="alert" className="text-danger text-sm">
            {errors.reasonCode.message}
          </p>
        ) : null}
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <Label htmlFor="return-description" className="text-ink-primary text-sm font-medium">
              Mô tả vấn đề gặp phải{reasonCode === "OTHER" ? " *" : " (không bắt buộc)"}
            </Label>
            <span className="text-ink-tertiary text-xs tabular-nums" aria-live="polite">
              {description.length}/{RETURN_DESCRIPTION_MAX}
            </span>
          </div>
          <Textarea
            id="return-description"
            rows={4}
            maxLength={RETURN_DESCRIPTION_MAX}
            aria-invalid={!!errors.description}
            aria-required={reasonCode === "OTHER"}
            disabled={pending}
            placeholder="Ví dụ: 20 cái trong thùng số 3 bị lem mực ở mặt sau."
            {...register("description")}
          />
          {errors.description?.message ? (
            <p role="alert" className="text-danger text-xs">
              {errors.description.message}
            </p>
          ) : null}
        </div>
      </section>

      <section className={CARD} aria-labelledby="return-resolution-heading">
        <h2 id="return-resolution-heading" className={HEADING}>
          {step(3)}. Phương án xử lý
        </h2>
        <div className="border-border-default bg-bg-subtle rounded-[var(--r-md)] border p-3">
          <p className="text-ink-primary text-sm font-semibold">Hoàn tiền</p>
          <p className="text-ink-secondary mt-0.5 text-xs">
            Giá trị hàng được duyệt và kho đã nhận lại được trừ vào các đợt còn nợ; phần đã thanh
            toán được chuyển khoản lại. Muốn đổi sang hàng khác, hãy chat với Sale để lập báo giá
            mới.
          </p>
        </div>
      </section>

      <section className={CARD} aria-labelledby="return-photos-heading">
        <h2 id="return-photos-heading" className={HEADING}>
          {step(4)}. Ảnh vấn đề
        </h2>
        <Controller
          control={control}
          name="photos"
          render={({ field }) => (
            <EvidenceUploader
              items={field.value.map((file) => ({
                key: keyOf(file),
                file,
                status: "ready" as const,
              }))}
              onAdd={(added) => field.onChange([...field.value, ...added])}
              onRemove={(key) => field.onChange(field.value.filter((file) => keyOf(file) !== key))}
              max={RETURN_PHOTO_MAX_COUNT}
              accept={RETURN_PHOTO_TYPES}
              validate={describeEvidenceRefusal}
              label="Ảnh chụp lỗi hoặc hư hỏng"
              hint="Sale duyệt dựa trên ảnh. Cần ít nhất 1 ảnh; JPEG, PNG hoặc WebP, mỗi ảnh tối đa 15 MB. Hiện chưa nhận video."
              disabled={pending}
              error={errors.photos?.message}
            />
          )}
        />
      </section>

      {error ? (
        <Alert tone="danger" title="Chưa gửi được yêu cầu">
          {error}
        </Alert>
      ) : null}
      <Alert tone="info" title="Sau khi gửi">
        Sale xem ảnh và quyết định trong giờ làm việc. Nếu được duyệt, bạn gửi số hàng được duyệt về
        kho trước hạn ghi trên yêu cầu, kèm số RMA trên kiện hàng.
      </Alert>
      <Button
        type="submit"
        className="min-h-11 w-full rounded-[var(--r-md)] sm:w-auto sm:px-8"
        disabled={pending}
      >
        {pending ? "Đang gửi..." : "Gửi yêu cầu trả hàng"}
      </Button>
    </form>
  );
}
