"use client";

import { Controller, type Control, type FieldErrors, type UseFormRegister } from "react-hook-form";

import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { isReturned } from "../lifecycle";
import { MAX_QUOTE_CARTONS, mayJoinProjectQuote } from "../quote-request-rules";
import type {
  Design,
  DesignProject,
  DesignStatus,
  ProjectQuoteFormValues,
  ProjectQuoteRequest,
  ProjectQuoteRequestInput,
} from "../types";
import { DesignStatusBadge } from "./design-status-badge";
import { CartonsInPieces, FIELD_ERROR } from "./quote-request-parts";

// The rows of the project quote dialog: the designs that can join the request ("add"), or the
// lines of the open request ("edit"), each a check box and its cartons.

export type QuoteRow = {
  designId: string;
  name: string;
  /** The variant, when the project's designs name it. */
  detail?: string | undefined;
  status: DesignStatus;
  returned: boolean;
  returnReason?: string | null | undefined;
  unitsPerCarton?: number | null | undefined;
  /** Not to be chosen: a design not approved in a closed project. */
  disabled: boolean;
  /** The row's starting values. */
  chosen: boolean;
  cartons: string;
};

/**
 * The designs that can join the request and are not on it yet, in the page's order (an approved,
 * waiting or returned design; approved only in a closed project). A single one starts chosen.
 */
export function addRowsOf(
  designs: readonly Design[],
  open: ProjectQuoteRequest | null,
  projectStatus: DesignProject["status"],
): QuoteRow[] {
  const rows = designs
    .filter((design) => mayJoinProjectQuote(design, projectStatus))
    .filter((design) => !open?.lines.some((line) => line.designId === design.id));
  return rows.map((design) => ({
    designId: design.id,
    name: design.name,
    detail: design.variant.label,
    status: design.status,
    returned: isReturned(design),
    unitsPerCarton: design.unitsPerCarton,
    disabled: false,
    chosen: rows.length === 1,
    cartons: "",
  }));
}

/**
 * The lines of the open request, each kept with its cartons. In a closed project a line whose
 * design is not approved cannot be kept (409 `DESIGN_PROJECT_ARCHIVED`): it starts unchosen, locked.
 */
export function editRowsOf(
  designs: readonly Design[],
  request: ProjectQuoteRequest,
  projectStatus: DesignProject["status"],
): QuoteRow[] {
  return request.lines.map((line) => {
    const design = designs.find((candidate) => candidate.id === line.designId);
    const locked = projectStatus !== "ACTIVE" && line.designStatus !== "APPROVED";
    return {
      designId: line.designId,
      name: line.designName,
      detail: design?.variant.label,
      status: line.designStatus,
      returned: line.designStatus === "DRAFT" && !!line.returnReason,
      returnReason: line.returnReason,
      unitsPerCarton: design?.unitsPerCarton,
      disabled: locked,
      chosen: !locked,
      cartons: String(line.cartons),
    };
  });
}

export const formValuesOf = (
  rows: readonly QuoteRow[],
  desiredDeliveryDate: string | null | undefined,
): ProjectQuoteFormValues => ({
  lines: rows.map(({ designId, chosen, cartons }) => ({ designId, chosen, cartons })),
  desiredDeliveryDate: desiredDeliveryDate ?? "",
});

/** One row: the check box with the design's name, its status unless approved, then its cartons. */
export function QuoteRowItem({
  row,
  index,
  control,
  register,
  errors,
  chosen,
  cartons,
  pending,
}: {
  row: QuoteRow;
  index: number;
  control: Control<ProjectQuoteFormValues, unknown, ProjectQuoteRequestInput>;
  register: UseFormRegister<ProjectQuoteFormValues>;
  errors: FieldErrors<ProjectQuoteFormValues>;
  /** The row as typed now. */
  chosen: boolean;
  cartons: string | undefined;
  pending: boolean;
}) {
  const rowId = `project-quote-${row.designId}`;
  const cartonsError = errors.lines?.[index]?.cartons?.message;
  return (
    <li className="border-border-default grid gap-2 rounded-[var(--r-md)] border p-3">
      <div className="flex min-h-11 items-center gap-3">
        <Controller
          control={control}
          name={`lines.${index}.chosen`}
          render={({ field: check }) => (
            <Checkbox
              id={`${rowId}-chosen`}
              checked={check.value}
              onCheckedChange={(next) => check.onChange(next === true)}
              disabled={pending || row.disabled}
            />
          )}
        />
        <Label htmlFor={`${rowId}-chosen`} className="min-w-0 flex-1 cursor-pointer">
          <span className="text-ink-primary block truncate">{row.name}</span>
          {row.detail ? (
            <span className="text-ink-tertiary block text-xs font-normal">{row.detail}</span>
          ) : null}
        </Label>
        {row.status === "APPROVED" ? null : (
          <DesignStatusBadge status={row.status} returned={row.returned} className="shrink-0" />
        )}
      </div>
      {row.returnReason ? (
        <p className="text-ink-secondary text-sm">Lý do trả lại: {row.returnReason}</p>
      ) : null}
      {chosen ? (
        <div className="grid gap-1">
          <Label htmlFor={`${rowId}-cartons`} className="text-sm">
            Số thùng mong muốn
          </Label>
          <Input
            id={`${rowId}-cartons`}
            type="number"
            inputMode="numeric"
            min={1}
            max={MAX_QUOTE_CARTONS}
            step={1}
            className="min-h-11 tabular-nums"
            disabled={pending}
            aria-invalid={cartonsError ? true : undefined}
            aria-describedby={
              [
                row.unitsPerCarton ? `${rowId}-cartons-pieces` : "",
                cartonsError ? `${rowId}-cartons-error` : "",
              ]
                .filter(Boolean)
                .join(" ") || undefined
            }
            {...register(`lines.${index}.cartons`)}
          />
          <CartonsInPieces
            id={`${rowId}-cartons-pieces`}
            unitsPerCarton={row.unitsPerCarton}
            cartons={cartons}
          />
          {cartonsError ? (
            <p id={`${rowId}-cartons-error`} role="alert" className={FIELD_ERROR}>
              {cartonsError}
            </p>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}
