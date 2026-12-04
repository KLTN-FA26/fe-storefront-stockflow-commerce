"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useEffectEvent, useRef } from "react";
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";

import { QUOTE_REQUEST_LABELS as L } from "@/constants/quote-request";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";

import { dateRefusalsOf, projectQuoteFieldErrorsOf } from "../quote-request-errors";
import { draftQuoteLines, projectQuoteFormSchema } from "../quote-request-schemas";
import { areQuoteLinesApproved } from "../quote-request-rules";
import type { QuoteRow } from "../quote-request-rules";
import type { Design, ProjectQuoteFormValues, ProjectQuoteRequestInput } from "../types";
import { focusFirstInvalid } from "./focus-invalid";
import { QuoteRowList } from "./project-quote-row-list";
import { ProjectQuoteDateField } from "./project-quote-rows";
import { QuotePreparationFields } from "./quote-preparation-fields";
import { useQuotePreparation } from "./use-quote-preparation";

export function BatchQuoteForm({
  projectId,
  designs,
  visible,
  error,
  formRef,
  onReady,
}: {
  projectId: string;
  designs: readonly Design[];
  visible: boolean;
  error: unknown;
  formRef: React.Ref<HTMLFormElement>;
  onReady: (input?: ProjectQuoteRequestInput) => void;
}) {
  const toggle = useForm({ defaultValues: { enabled: false } });
  const enabled = useWatch({ control: toggle.control, name: "enabled" });
  const hasApproved = designs.some((design) => design.status === "APPROVED");
  const preparation = useQuotePreparation(projectId);
  const rows: QuoteRow[] = designs.map((design) => ({
    designId: design.id,
    name: design.name,
    status: design.status,
    returned: !!design.lastReturn,
    unitsPerCarton: design.unitsPerCarton,
    disabled: design.status !== "APPROVED",
    chosen: design.status === "APPROVED",
    cartons: "",
  }));
  const form = useForm<ProjectQuoteFormValues, unknown, ProjectQuoteRequestInput>({
    resolver: zodResolver(projectQuoteFormSchema),
    defaultValues: {
      lines: rows.map(({ designId, chosen, cartons }) => ({ designId, chosen, cartons })),
      desiredDeliveryDate: "",
      multipleDates: false,
      deliveryDates: [],
    },
  });
  const { fields } = useFieldArray({ control: form.control, name: "lines" });
  const typed = useWatch({ control: form.control, name: "lines" });
  const last = useRef<ProjectQuoteRequestInput | null>(null);
  const applyRefusal = useEffectEvent((error: unknown) => {
    if (!error || !last.current) return;
    preparation.capture(error, last.current);
    const found = projectQuoteFieldErrorsOf(error);
    for (const [name, message] of found
      ? dateRefusalsOf(found, form.getValues("multipleDates"))
      : [])
      form.setError(name, { message });
    for (const [index, message] of found?.cartons ?? []) {
      const id = last.current.lines[index]?.designId;
      const row = form.getValues("lines").findIndex((line) => line.designId === id);
      if (row >= 0)
        form.setError(("lines." + row + ".cartons") as `lines.${number}.cartons`, { message });
    }
  });
  useEffect(() => {
    applyRefusal(error);
  }, [error]);
  return (
    <form
      ref={formRef}
      hidden={!visible}
      noValidate
      className={visible ? "grid gap-4" : "hidden"}
      onSubmit={(event) => {
        if (!enabled) {
          event.preventDefault();
          onReady();
          return;
        }
        void form.handleSubmit(
          async (input) => {
            if (!areQuoteLinesApproved(input.lines, designs)) {
              form.setError("lines", { message: L.notApproved });
              return;
            }
            last.current = input;
            const prepared = await preparation.prepare(input);
            if (prepared) onReady(prepared);
          },
          (_errors, invalid) => focusFirstInvalid(invalid),
        )(event);
      }}
    >
      <div className="flex min-h-11 items-center gap-2">
        <Controller
          control={toggle.control}
          name="enabled"
          render={({ field }) => (
            <Checkbox
              id="batch-quote-enabled"
              checked={field.value}
              disabled={!hasApproved}
              onCheckedChange={(checked) => field.onChange(checked === true)}
            />
          )}
        />
        <Label htmlFor="batch-quote-enabled">{L.batchQuote}</Label>
        {!hasApproved ? <span className="text-ink-tertiary text-xs">{L.notApproved}</span> : null}
      </div>
      {enabled ? (
        <>
          <QuoteRowList
            legend={L.batchQuote}
            projectStatus="ACTIVE"
            rows={rows}
            fields={fields}
            typed={typed}
            refusedRows={new Map()}
            form={form}
            pending={preparation.checking}
          />
          <ProjectQuoteDateField
            control={form.control}
            errors={form.formState.errors}
            disabled={preparation.checking}
            hinted
            // A submission's ask joins the open request: a blank date keeps its dates (BE mergeLines).
            keptDate={
              preparation.options.isSuccess
                ? preparation.keptDates(preparation.options.data.openRequest)
                : undefined
            }
          />
          <QuotePreparationFields
            state={preparation}
            disabled={preparation.checking}
            draft={{
              lines: draftQuoteLines(
                rows.map((row, index) => ({
                  designId: row.designId,
                  chosen: typed[index]?.chosen,
                  cartons: typed[index]?.cartons,
                })),
              ),
            }}
          />
        </>
      ) : null}
    </form>
  );
}
