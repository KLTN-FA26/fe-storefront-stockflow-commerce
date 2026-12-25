"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useEffect, type ComponentProps } from "react";
import { useForm, type UseFormSetError } from "react-hook-form";

import { Alert } from "@/components/shared";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { paperForm } from "@/components/storefront/auth/paper-form";
import { cta } from "@/components/storefront/cta";
import { PRODUCT_PARAM } from "@/components/storefront/home/stage/quote-target";
import { IntentLink } from "@/components/storefront/intent-link";
import { APP_ROUTES } from "@/constants";
import { productAt } from "@/content/pages/products";
import { ApiError } from "@/lib/api/error";
import { cn } from "@/lib/cn";

import { describeLeadError, useSubmitLead } from "../mutations";
import {
  EMPTY_LEAD_FORM,
  LEAD_INTERESTS,
  leadFormSchema,
  toLeadRequest,
  type LeadFormInput,
  type LeadFormValues,
} from "../schemas";
import { LeadConsentField, LeadInterestsField } from "./lead-choice-fields";
import { LeadErrors } from "./lead-errors";
import { fieldA11y, LeadField, LeadFieldset } from "./lead-field";
import { LeadProvinceField } from "./lead-province-field";

const FIELDS = new Set<string>(Object.keys(EMPTY_LEAD_FORM));

/** A field the BE refused goes back under its input (the BE words it in Vietnamese). */
function showFieldErrors(error: unknown, setError: UseFormSetError<LeadFormInput>) {
  if (!(error instanceof ApiError)) return;
  for (const { field, message } of error.fieldErrorDetails) {
    if (FIELDS.has(field)) setError(field as keyof LeadFormInput, { message });
  }
}

export function LeadForm({
  onSent,
  onCompany,
}: {
  onSent: () => void;
  /** The company's name as typed, whenever a field is left: it may have been filled in from another one. */
  onCompany: (name: string) => void;
}) {
  const submit = useSubmitLead();
  const {
    register,
    control,
    handleSubmit,
    setError,
    setValue,
    getValues,
    formState: { errors },
  } = useForm<LeadFormInput, unknown, LeadFormValues>({
    resolver: zodResolver(leadFormSchema),
    defaultValues: EMPTY_LEAD_FORM,
  });

  // Somebody sent here by a product's own button need not say again which one it was. Read from the address only here:
  // the page is the same for everybody and is served ready made.
  useEffect(() => {
    const product = productAt(new URLSearchParams(window.location.search).get(PRODUCT_PARAM));
    if (!product) return;
    setValue(
      "interests",
      LEAD_INTERESTS.filter((kind) => product.code.startsWith(`${kind}_`)),
    );
    setValue("note", `Quan tâm: ${product.name}`);
  }, [setValue]);

  const send = handleSubmit((values) => {
    // The button stays in reach while it sends, so focus is still on it when an answer comes; a second press is idle.
    if (submit.isPending) return;
    // Sent with the Enter key the field was never left.
    onCompany(values.companyName);
    // The honeypot is filled: a bot. It is told what a person is told, and nothing is sent.
    if (values.website.trim() !== "") {
      onSent();
      return;
    }
    submit.mutate(toLeadRequest(values), {
      onSuccess: onSent,
      onError: (error) => showFieldErrors(error, setError),
    });
  });

  const text = (
    id: string,
    name: keyof LeadFormInput,
    {
      hint,
      optional,
      ...extra
    }: { hint?: boolean; optional?: boolean } & ComponentProps<typeof Input> = {},
  ) => (
    <Input
      {...fieldA11y(id, errors[name]?.message, {
        hint: hint ?? false,
        optional: optional ?? false,
      })}
      {...extra}
      {...register(name)}
    />
  );

  return (
    <form
      onSubmit={send}
      onBlur={() => onCompany(getValues("companyName"))}
      noValidate
      className={cn(paperForm, "grid gap-9")}
    >
      <LeadFieldset legend="Thông tin doanh nghiệp">
        <LeadField
          id="lead-company"
          label="Tên doanh nghiệp"
          error={errors.companyName?.message}
          className="sm:col-span-2"
        >
          {text("lead-company", "companyName", { autoComplete: "organization" })}
        </LeadField>
        <LeadField
          id="lead-tax-code"
          label="Mã số thuế"
          hint="10 chữ số, đơn vị phụ thuộc 13 chữ số"
          error={errors.taxCode?.message}
        >
          {text("lead-tax-code", "taxCode", {
            hint: true,
            inputMode: "numeric",
            spellCheck: false,
          })}
        </LeadField>
        <LeadProvinceField control={control} />
      </LeadFieldset>

      <LeadFieldset legend="Người liên hệ">
        <LeadField id="lead-contact" label="Họ và tên" error={errors.contactName?.message}>
          {text("lead-contact", "contactName", { autoComplete: "name" })}
        </LeadField>
        <LeadField id="lead-title" label="Chức vụ" optional error={errors.contactTitle?.message}>
          {text("lead-title", "contactTitle", {
            optional: true,
            autoComplete: "organization-title",
          })}
        </LeadField>
        <LeadField id="lead-phone" label="Số điện thoại" error={errors.phone?.message}>
          {text("lead-phone", "phone", { type: "tel", inputMode: "tel", autoComplete: "tel" })}
        </LeadField>
        <LeadField id="lead-email" label="Email" error={errors.email?.message}>
          {text("lead-email", "email", { type: "email", autoComplete: "email", spellCheck: false })}
        </LeadField>
      </LeadFieldset>

      <LeadFieldset legend="Nhu cầu đặt hàng">
        <LeadInterestsField control={control} />
        <LeadField
          id="lead-volume"
          label="Số lượng dự kiến mỗi tháng"
          optional
          hint="Ví dụ: khoảng 20.000 ly"
          error={errors.monthlyVolume?.message}
          className="sm:col-span-2"
        >
          {text("lead-volume", "monthlyVolume", { hint: true, optional: true })}
        </LeadField>
        <LeadField
          id="lead-note"
          label="Ghi chú"
          optional
          error={errors.note?.message}
          className="sm:col-span-2"
        >
          <Textarea
            {...fieldA11y("lead-note", errors.note?.message, { optional: true })}
            rows={3}
            {...register("note")}
          />
        </LeadField>
      </LeadFieldset>

      {/* Honeypot: off screen, out of the tab order and hidden from assistive technology. */}
      <div aria-hidden="true" className="sr-only">
        <label htmlFor="lead-website">Website</label>
        <input
          id="lead-website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          {...register("website")}
        />
      </div>

      <LeadConsentField control={control} />

      {submit.error ? (
        <div role="alert">
          <Alert tone="danger">{describeLeadError(submit.error)}</Alert>
        </div>
      ) : null}

      <LeadErrors errors={errors} />

      <div className="flex flex-wrap items-center gap-x-7 gap-y-4">
        <button
          type="submit"
          aria-disabled={submit.isPending || undefined}
          className={cta({ size: "screen" })}
        >
          {submit.isPending ? <Loader2 aria-hidden className="size-4 animate-spin" /> : null}
          {submit.isPending ? "Đang gửi..." : "Gửi yêu cầu"}
        </button>
        <p className="text-support text-ink-secondary">
          Đã có tài khoản?{" "}
          <IntentLink
            href={APP_ROUTES.login}
            className="m-link text-ink-primary inline-flex min-h-11 items-center font-medium underline underline-offset-4"
          >
            Đăng nhập
          </IntentLink>
        </p>
      </div>
    </form>
  );
}
