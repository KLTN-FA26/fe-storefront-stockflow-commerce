"use client";

import { useController, type Control } from "react-hook-form";

import { BRAND } from "@/constants/brand";
import { SITE_PAGES } from "@/constants/site-pages";
import { cn } from "@/lib/cn";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { IntentLink } from "@/components/storefront/intent-link";

import {
  LEAD_INTEREST_LABELS,
  LEAD_INTERESTS,
  type LeadFormInput,
  type LeadFormValues,
  type LeadInterest,
} from "../schemas";
import { FieldError } from "./lead-field";

type LeadControl = Control<LeadFormInput, unknown, LeadFormValues>;

const CHOICE =
  "has-[[data-state=checked]]:border-ink-primary has-[[data-state=checked]]:bg-bg-subtle flex min-h-12 cursor-pointer items-center gap-3 rounded-[var(--r-sm)] border border-(--field-line) bg-(--field) px-3.5 font-medium";

/** Any of the families the company prints, or none. */
export function LeadInterestsField({ control }: { control: LeadControl }) {
  const { field } = useController({ control, name: "interests" });
  const chosen = new Set<LeadInterest>(field.value);
  const toggle = (interest: LeadInterest, on: boolean) => {
    const next = new Set(chosen);
    if (on) next.add(interest);
    else next.delete(interest);
    // Kept in the order of the list, whatever order they were ticked in.
    field.onChange(LEAD_INTERESTS.filter((value) => next.has(value)));
  };

  return (
    <fieldset className="sm:col-span-2">
      <legend className="text-support mb-2 leading-snug font-medium">
        Sản phẩm quan tâm{" "}
        <span className="text-ink-tertiary text-note ml-1 font-normal">(không bắt buộc)</span>
      </legend>
      <div className="grid grid-cols-2 gap-x-5 gap-y-3">
        {LEAD_INTERESTS.map((interest) => (
          <Label key={interest} className={CHOICE}>
            <Checkbox
              aria-label={LEAD_INTEREST_LABELS[interest]}
              checked={chosen.has(interest)}
              onCheckedChange={(checked) => toggle(interest, checked === true)}
            />
            {LEAD_INTEREST_LABELS[interest]}
          </Label>
        ))}
      </div>
    </fieldset>
  );
}

/** A policy page in a new tab, so what was typed into the form stays. */
function PolicyLink({ href, children }: { href: string; children: string }) {
  return (
    <IntentLink
      href={href}
      target="_blank"
      rel="noopener"
      className="m-link text-ink-primary underline underline-offset-4"
    >
      {children}
    </IntentLink>
  );
}

/** Required: the details are processed only with the person's consent; the privacy page says what is kept. */
export function LeadConsentField({ control }: { control: LeadControl }) {
  const {
    field: { ref, value, onChange, onBlur },
    fieldState,
  } = useController({ control, name: "consent" });
  const error = fieldState.error?.message;
  return (
    <div className="grid gap-2">
      <Label
        htmlFor="lead-consent"
        className={cn(
          "items-start gap-3 font-normal",
          error ? "text-danger-ink" : "text-ink-secondary",
        )}
      >
        <Checkbox
          ref={ref}
          id="lead-consent"
          checked={value}
          onCheckedChange={(checked) => onChange(checked === true)}
          onBlur={onBlur}
          aria-required
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "lead-consent-error" : undefined}
          aria-labelledby="lead-consent-text"
        />
        <span id="lead-consent-text">
          Tôi đồng ý để {BRAND.name} xử lý dữ liệu cá nhân đã cung cấp cho mục đích liên hệ tư vấn
          và mở tài khoản.
        </span>
      </Label>
      {/* Outside the label, so following a link does not tick the box. */}
      <p className="text-ink-secondary text-note pl-9">
        Xem <PolicyLink href={SITE_PAGES.privacy.href}>{SITE_PAGES.privacy.label}</PolicyLink> và{" "}
        <PolicyLink href={SITE_PAGES.terms.href}>{SITE_PAGES.terms.label}</PolicyLink>.
      </p>
      <div className="pl-9">
        <FieldError id="lead-consent" error={error} />
      </div>
    </div>
  );
}
