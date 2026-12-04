"use client";

import type { FieldArrayWithId, UseFormReturn } from "react-hook-form";

import type { QuoteRow } from "../quote-request-rules";
import type { DesignProject, ProjectQuoteFormValues, ProjectQuoteRequestInput } from "../types";
import { QuoteRowItem } from "./project-quote-rows";
import { FIELD_ERROR } from "./quote-request-parts";

/**
 * The rows of the project quote dialog under their legend, the list's own error, and what the
 * cartons are (a suggestion; approved designs only in a closed project). A row the BE refused
 * (`refusedRows`) is locked, its reason under its name.
 */
export function QuoteRowList({
  legend,
  projectStatus,
  rows,
  fields,
  typed,
  refusedRows,
  form,
  pending,
}: {
  legend: string;
  projectStatus: DesignProject["status"];
  rows: readonly QuoteRow[];
  fields: readonly FieldArrayWithId<ProjectQuoteFormValues, "lines">[];
  /** The rows as typed now. */
  typed: ProjectQuoteFormValues["lines"];
  refusedRows: ReadonlyMap<string, string>;
  form: UseFormReturn<ProjectQuoteFormValues, unknown, ProjectQuoteRequestInput>;
  pending: boolean;
}) {
  const errors = form.formState.errors;
  const listError = errors.lines?.root?.message ?? errors.lines?.message;
  return (
    <fieldset
      className="grid gap-2"
      aria-describedby={listError ? "project-quote-lines-error" : undefined}
    >
      <legend className="text-ink-primary mb-1 text-sm font-medium">{legend}</legend>
      <ul className="grid gap-2">
        {fields.map((field, index) => {
          const row = rows[index];
          if (!row) return null;
          const refusal = refusedRows.get(row.designId);
          return (
            <QuoteRowItem
              key={field.id}
              row={refusal ? { ...row, disabled: true } : row}
              note={refusal}
              index={index}
              control={form.control}
              register={form.register}
              errors={errors}
              chosen={typed[index]?.chosen ?? false}
              cartons={typed[index]?.cartons}
              pending={pending}
            />
          );
        })}
      </ul>
      {listError ? (
        <p id="project-quote-lines-error" role="alert" className={FIELD_ERROR}>
          {listError}
        </p>
      ) : null}
      <p className="text-ink-tertiary text-xs">
        {projectStatus === "ACTIVE"
          ? "Số thùng chỉ là gợi ý: Sale sẽ đề xuất số thùng và giá trong báo giá."
          : "Dự án đã đóng nên chỉ chọn được bản đã duyệt. Số thùng chỉ là gợi ý."}
      </p>
    </fieldset>
  );
}
