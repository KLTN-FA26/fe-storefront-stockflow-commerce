"use client";

import { formatNumber } from "@/lib/format";

import { QuoteRowItem, type QuoteForm } from "./project-quote-rows";
import { FIELD_ERROR } from "./quote-request-parts";

import type { QuoteRow } from "../quote-request-rules";
import type { ProjectQuoteFormValues } from "../types";
import type { FieldArrayWithId } from "react-hook-form";

/**
 * The designs to ask for, each with its cartons beside it, then the list's own error and what is not in the list. A row
 * the BE refused (`refusedRows`) is locked, its reason under its name.
 */
export function QuoteRowList({
  legend,
  rows,
  fields,
  typed,
  refusedRows,
  folded = false,
  only = -1,
  unapproved,
  form,
  pending,
}: {
  legend: string;
  rows: readonly QuoteRow[];
  fields: readonly FieldArrayWithId<ProjectQuoteFormValues, "lines">[];
  /** The rows as typed now. */
  typed: ProjectQuoteFormValues["lines"];
  refusedRows: ReadonlyMap<string, string>;
  /** Rows that cannot be asked for are counted in one line instead of standing there locked. */
  folded?: boolean;
  /** The one row there is to ask for (its index): the cursor starts in its cartons. */
  only?: number;
  /** How many designs of the project are left out, being not approved yet. */
  unapproved: number;
  form: QuoteForm;
  pending: boolean;
}) {
  const errors = form.formState.errors;
  const asked = folded ? rows.filter((row) => row.disabled).length : 0;
  const listError = errors.lines?.root?.message ?? errors.lines?.message;
  return (
    <fieldset aria-describedby={listError ? "project-quote-lines-error" : undefined}>
      <legend className="sr-only">{legend}</legend>
      <div
        aria-hidden="true"
        className="border-border-strong text-note flex justify-between border-b pb-2 font-semibold"
      >
        <span>{legend}</span>
        <span className="hidden w-40 sm:block">Số thùng</span>
      </div>
      <ul className="divide-border-default border-border-default divide-y border-b">
        {fields.map((field, index) => {
          const row = rows[index];
          if (!row || (folded && row.disabled)) return null;
          const refusal = refusedRows.get(row.designId);
          return (
            <QuoteRowItem
              key={field.id}
              row={refusal ? { ...row, disabled: true } : row}
              note={refusal}
              index={index}
              form={form}
              chosen={!row.disabled && (typed[index]?.chosen ?? false)}
              cartons={typed[index]?.cartons}
              pending={pending}
              first={index === only}
              twin={rows.some((other) => other !== row && other.name === row.name)}
            />
          );
        })}
        {asked > 0 ? (
          <li className="text-note text-ink-secondary py-3">
            {formatNumber(asked)} bản đã yêu cầu báo giá
          </li>
        ) : null}
      </ul>
      {listError ? (
        <p id="project-quote-lines-error" role="alert" className={`mt-3 ${FIELD_ERROR}`}>
          {listError}
        </p>
      ) : null}
      <p className="text-note text-ink-secondary mt-3 text-pretty">
        Số thùng chính thức ghi trong báo giá.
        {unapproved > 0 ? ` ${formatNumber(unapproved)} bản chưa duyệt sẽ xin báo giá sau.` : ""}
      </p>
    </fieldset>
  );
}
