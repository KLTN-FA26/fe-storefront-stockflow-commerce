"use client";

import { Controller, useForm, useWatch, type FieldErrors } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { deskColumn } from "@/components/storefront/desk/desk-page";
import { EvidenceUploader } from "@/components/storefront/evidence-uploader";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { bringIntoView } from "@/lib/bring-into-view";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format/number";
import {
  NAMED_FAULT_REASONS,
  RETURN_DESCRIPTION_MAX,
  RETURN_PHOTO_MAX_COUNT,
  RETURN_PHOTO_TYPES,
  RETURN_REASON_LABEL,
  describeEvidenceRefusal,
  type ReturnEligibility,
} from "@/lib/returns";

import {
  allowedReturnReasons,
  amountOf,
  deliveredText,
  lastDayOf,
  lineName,
  lineSaid,
  numberedDeliveries,
  piecesPerChoice,
  quantitiesFor,
  returnFormSchema,
  type ReturnFormInput,
  type ReturnFormValues,
  type ReturnableLine,
} from "../return-form";
import { ReturnDeliveries } from "./return-deliveries";
import { ReturnGoods } from "./return-goods";
import { ReturnReasonPicker } from "./return-reason-picker";
import { ReturnRequestCover } from "./return-request-cover";
import { AfterSending, ReturnPart } from "./return-request-parts";
import { ReturnRequestSend, ReturnRequestSlip } from "./return-request-slip";

import type { Order } from "../types";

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

/** The parts of the page in the order one thinks of them, by what each of them asks for. */
const PARTS = [
  ["shipmentId", "return-goods"],
  ["quantities", "return-goods"],
  ["reasonCode", "return-reason"],
  ["description", "return-reason"],
  ["photos", "return-photos"],
] as const;

/** What is missing is told by the field itself once one is led to it: an alert each would all speak at once. */
const GOODS_ERROR = "return-goods-error";
const REASON_ERROR = "return-reason-error";
const DESCRIPTION_ERROR = "return-description-error";

/** Leads to the first part with something missing: the button that found it is a window away. */
function showFirst(errors: FieldErrors<ReturnFormInput>) {
  const part = PARTS.find(([field]) => errors[field]);
  const section = part ? document.getElementById(part[1]) : null;
  bringIntoView(section);
  section
    ?.querySelector<HTMLElement>(
      part?.[0] === "description"
        ? "textarea"
        : ":is(input, button):not(:disabled, [aria-hidden='true'])",
    )
    ?.focus({ preventScroll: true });
}

interface ReturnRequestFormProps {
  order: Pick<
    Order,
    "orderId" | "orderNumber" | "shipments" | "deliveryFailures" | "deliveryState" | "timeline"
  >;
  /** The delivered shipments (WF-05 TH-1), and whether the customer has to name the one the goods came on. */
  eligibility: Extract<ReturnEligibility, { kind: "open" }>;
  /** The contract's complaint period, else the BE default. */
  windowDays: number;
  /** What is left to return of each line, for the delivery chosen (undefined: none chosen yet). */
  linesOf: (shipmentId: string | undefined) => readonly ReturnableLine[];
  defaultShipmentId: string | undefined;
  pending: boolean;
  /** The request waits for the network to come back. */
  paused: boolean;
  /** Why the last attempt failed (Vietnamese, by BE code). */
  error: string | undefined;
  onSubmit: (values: ReturnFormValues) => void;
}

/** A claim for goods to go back (kltn-docs 17 §4.10, steps 37 and 38): which ones, what is wrong, the photos of it. */
export function ReturnRequestForm({
  order,
  eligibility,
  windowDays,
  linesOf,
  defaultShipmentId,
  pending,
  paused,
  error,
  onSubmit,
}: ReturnRequestFormProps) {
  const { shipments, needsChoice } = eligibility;
  const {
    control,
    register,
    handleSubmit,
    getValues,
    setValue,
    resetField,
    formState: { errors, isSubmitted },
  } = useForm<ReturnFormInput, unknown, ReturnFormValues>({
    // The rules follow the delivery that is chosen: its goods, its limits.
    resolver: (values, context, options) =>
      zodResolver(returnFormSchema(linesOf(values.shipmentId), { shipments, needsChoice }))(
        values,
        context,
        options,
      ),
    shouldFocusError: false,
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
  const photos = useWatch({ control, name: "photos" });
  const shipmentId = useWatch({ control, name: "shipmentId" });
  const lines = linesOf(shipmentId);
  // BR-RMA-002: once a printed line is chosen, only the named faults are offered. "Khác" is not offered at all where
  // every line is printed: whichever is chosen, it could never be sent.
  const reasons = lines.every((line) => line.printed)
    ? NAMED_FAULT_REASONS
    : allowedReturnReasons(lines, quantities);

  const setQuantities = (of: readonly ReturnableLine[], next: Record<string, number>) => {
    setValue("quantities", next, { shouldValidate: isSubmitted });
    // A reason the chosen goods no longer allow is cleared rather than left selected but hidden.
    const reason = getValues("reasonCode");
    if (reason && !allowedReturnReasons(of, next).includes(reason)) resetField("reasonCode");
  };
  // Another delivery offers other lines and other limits: keep what still fits, drop the rest.
  const chooseDelivery = (next: string) => {
    setValue("shipmentId", next);
    setQuantities(linesOf(next), quantitiesFor(linesOf(next), getValues("quantities")));
  };
  // Goods picked in another delivery than the chosen one choose theirs: a claim is about one of them.
  const take = (delivery: string | undefined, lineId: string, count: number) => {
    if (delivery === undefined || delivery === shipmentId) {
      return setQuantities(lines, { ...getValues("quantities"), [lineId]: count });
    }
    setValue("shipmentId", delivery);
    setQuantities(linesOf(delivery), { ...quantitiesFor(linesOf(delivery)), [lineId]: count });
  };

  // `quantities` holds both its own message (nothing chosen) and one per line id. The resolver
  // files the own message under `root` when a line id starts with a digit (it reads that as an
  // array index), so both places are read.
  const quantityErrors = errors.quantities as
    ({ message?: string } & Record<string, { message?: string } | undefined>) | undefined;
  const nothingChosen =
    errors.shipmentId?.message ?? quantityErrors?.message ?? quantityErrors?.root?.message;
  const chosen = lines.filter((line) => (quantities[line.lineId] ?? 0) > 0);
  const goods = (delivery: string | undefined, of: readonly ReturnableLine[]) => {
    const here = delivery === undefined || delivery === shipmentId;
    return (
      <ReturnGoods
        lines={of}
        valueOf={(lineId) => (here ? (quantities[lineId] ?? 0) : 0)}
        onChange={(lineId, count) => take(delivery, lineId, count)}
        errorOf={(lineId) => (here ? quantityErrors?.[lineId]?.message : undefined)}
        describedBy={typeof nothingChosen === "string" ? GOODS_ERROR : undefined}
        disabled={pending}
        beside={delivery !== undefined}
      />
    );
  };

  return (
    <form data-full="" noValidate onSubmit={handleSubmit(onSubmit, showFirst)}>
      <ReturnRequestCover
        orderId={order.orderId}
        orderNumber={order.orderNumber}
        lastDay={lastDayOf(eligibility, shipmentId, windowDays)}
      >
        {needsChoice && !shipmentId
          ? "Hạn trả hàng tính từ ngày của từng lần giao."
          : "Quý khách chọn hàng, cho biết lỗi và gửi ảnh chụp lỗi."}
      </ReturnRequestCover>
      <div
        className={cn(
          deskColumn,
          "grid gap-x-16 gap-y-12 pt-10 pb-20 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start",
        )}
      >
        <div className="min-w-0 space-y-14">
          <ReturnPart
            id="return-goods"
            title="Hàng muốn trả"
            note={[
              needsChoice ? "Mỗi yêu cầu trả hàng dành cho một lần giao." : null,
              lines.some((line) => piecesPerChoice(line) > 1)
                ? "Chúng tôi nhận trả theo thùng nguyên."
                : null,
            ]
              .filter(Boolean)
              .join(" ")}
          >
            {needsChoice ? (
              <ReturnDeliveries
                deliveries={numberedDeliveries(order, shipments)}
                value={shipmentId}
                onChange={chooseDelivery}
                disabled={pending}
              >
                {(shipment) => {
                  const id = shipment.shipmentId ?? "";
                  if (shipment.returnable && (shipment.lines || id === shipmentId)) {
                    return goods(id, linesOf(id));
                  }
                  return shipment.lines ? (
                    <p className="text-note text-ink-secondary py-1">
                      {deliveredText(linesOf(id))}
                    </p>
                  ) : null;
                }}
              </ReturnDeliveries>
            ) : (
              goods(undefined, lines)
            )}
            {typeof nothingChosen === "string" ? (
              <p id={GOODS_ERROR} className="text-danger-ink text-note mt-4 font-medium">
                {nothingChosen}
              </p>
            ) : null}
          </ReturnPart>

          <ReturnPart
            id="return-reason"
            title="Lỗi của hàng"
            note={
              reasons.includes("OTHER")
                ? null
                : "Hàng in theo thiết kế riêng chỉ nhận trả khi có lỗi cụ thể."
            }
          >
            <Controller
              control={control}
              name="reasonCode"
              render={({ field }) => (
                <ReturnReasonPicker
                  reasons={reasons}
                  value={field.value}
                  onChange={field.onChange}
                  disabled={pending}
                  errorId={errors.reasonCode ? REASON_ERROR : undefined}
                />
              )}
            />
            {errors.reasonCode?.message ? (
              <p id={REASON_ERROR} className="text-danger-ink text-note mt-4 font-medium">
                {errors.reasonCode.message}
              </p>
            ) : null}
            <div className="mt-7">
              <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                <Label htmlFor="return-description">
                  Mô tả lỗi{reasonCode === "OTHER" ? "" : " (không bắt buộc)"}
                </Label>
                <span className="text-note text-ink-secondary tabular-nums">
                  {formatNumber(description.length)}/{formatNumber(RETURN_DESCRIPTION_MAX)}
                </span>
              </div>
              <Textarea
                id="return-description"
                rows={4}
                maxLength={RETURN_DESCRIPTION_MAX}
                aria-invalid={!!errors.description}
                aria-describedby={errors.description ? DESCRIPTION_ERROR : undefined}
                aria-required={reasonCode === "OTHER"}
                disabled={pending}
                placeholder="Ví dụ: 20 cái trong thùng số 3 bị lem mực ở mặt sau."
                {...register("description")}
              />
              {errors.description?.message ? (
                <p id={DESCRIPTION_ERROR} className="text-danger-ink text-note mt-2 font-medium">
                  {errors.description.message}
                </p>
              ) : null}
            </div>
          </ReturnPart>

          <ReturnPart
            id="return-photos"
            title="Ảnh chụp lỗi"
            note="Chúng tôi duyệt yêu cầu dựa trên ảnh, cần ít nhất 1 ảnh."
          >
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
                  onRemove={(key) =>
                    field.onChange(field.value.filter((file) => keyOf(file) !== key))
                  }
                  max={RETURN_PHOTO_MAX_COUNT}
                  accept={RETURN_PHOTO_TYPES}
                  validate={describeEvidenceRefusal}
                  label="Ảnh chụp lỗi hoặc hư hỏng"
                  hint="JPEG, PNG hoặc WebP, mỗi ảnh tối đa 15 MB. Hiện chưa nhận video."
                  disabled={pending}
                  error={errors.photos?.message}
                />
              )}
            />
          </ReturnPart>

          <AfterSending />
        </div>

        <aside className="min-w-0 lg:sticky lg:top-[calc(var(--header-h)+1.5rem)]">
          <ReturnRequestSlip
            goods={chosen.map((line) => {
              const pieces = (quantities[line.lineId] ?? 0) * piecesPerChoice(line);
              const cartons = amountOf(line, pieces);
              const inPieces = `${formatNumber(pieces)} cái`;
              return {
                key: line.lineId,
                said: lineSaid(line),
                src: line.previewUrl,
                name: lineName(line),
                amount: cartons === inPieces ? inPieces : `${cartons} (${inPieces})`,
              };
            })}
            reason={reasonCode ? RETURN_REASON_LABEL[reasonCode] : null}
            photos={photos.length}
            asked={{
              goods: !!nothingChosen,
              reason: !!errors.reasonCode,
              photos: !!errors.photos,
            }}
          >
            <ReturnRequestSend pending={pending} paused={paused} error={error} />
          </ReturnRequestSlip>
        </aside>
      </div>
    </form>
  );
}
