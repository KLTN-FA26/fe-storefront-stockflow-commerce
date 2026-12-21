"use client";

import { Controller, useWatch } from "react-hook-form";

import { DesiredDatesField } from "./desired-dates-field";

import type {
  ProjectQuoteFormValues,
  ProjectQuoteRequestInput,
  QuoteRequestFormValues,
  QuoteRequestInput,
} from "../types";
import type { ReactNode } from "react";
import type { Control, FieldErrors } from "react-hook-form";

// "Tôi muốn giao nhiều đợt" (kế hoạch 2 §C) bound to each quote request form: the switch, the list and
// the batch count (HOP-DONG-API 18/12 §10) are fields of the form, the one date (`children`) shows while the switch is off. Two
// wrappers because RHF types a control by its form; the field itself is `DesiredDatesField`.

type Props<Values extends object, Input> = {
  control: Control<Values, unknown, Input>;
  errors: FieldErrors<Values>;
  idPrefix: string;
  disabled: boolean;
  children: ReactNode;
};

/** A design's ask ("Thêm vào yêu cầu báo giá của dự án" on one design). */
export function QuoteDesiredDates({
  control,
  errors,
  idPrefix,
  disabled,
  children,
}: Props<QuoteRequestFormValues, QuoteRequestInput>) {
  const seed = useWatch({ control, name: "desiredDeliveryDate" });
  return (
    <Controller
      control={control}
      name="multipleDates"
      render={({ field: multiple }) => (
        <Controller
          control={control}
          name="deliveryDates"
          render={({ field: dates }) => (
            <Controller
              control={control}
              name="desiredBatchCount"
              render={({ field: count }) => (
                <DesiredDatesField
                  idPrefix={idPrefix}
                  multiple={multiple.value ?? false}
                  onMultipleChange={multiple.onChange}
                  dates={dates.value ?? []}
                  onDatesChange={dates.onChange}
                  seed={seed}
                  errors={errors.deliveryDates}
                  batchCount={count.value ?? ""}
                  onBatchCountChange={count.onChange}
                  batchCountError={errors.desiredBatchCount?.message}
                  disabled={disabled}
                >
                  {children}
                </DesiredDatesField>
              )}
            />
          )}
        />
      )}
    />
  );
}

/** The project dialog, the batch form and the merge ask: the request's dates. */
export function ProjectDesiredDates({
  control,
  errors,
  idPrefix,
  disabled,
  children,
}: Props<ProjectQuoteFormValues, ProjectQuoteRequestInput>) {
  const seed = useWatch({ control, name: "desiredDeliveryDate" });
  return (
    <Controller
      control={control}
      name="multipleDates"
      render={({ field: multiple }) => (
        <Controller
          control={control}
          name="deliveryDates"
          render={({ field: dates }) => (
            <Controller
              control={control}
              name="desiredBatchCount"
              render={({ field: count }) => (
                <DesiredDatesField
                  idPrefix={idPrefix}
                  multiple={multiple.value ?? false}
                  onMultipleChange={multiple.onChange}
                  dates={dates.value ?? []}
                  onDatesChange={dates.onChange}
                  seed={seed}
                  errors={errors.deliveryDates}
                  batchCount={count.value ?? ""}
                  onBatchCountChange={count.onChange}
                  batchCountError={errors.desiredBatchCount?.message}
                  disabled={disabled}
                >
                  {children}
                </DesiredDatesField>
              )}
            />
          )}
        />
      )}
    />
  );
}
