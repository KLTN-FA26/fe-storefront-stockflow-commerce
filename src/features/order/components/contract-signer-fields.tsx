"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import type { FieldErrors, UseFormRegisterReturn } from "react-hook-form";

const FIELDS = [
  { name: "signerName", label: "Họ tên người ký", autoComplete: "name" },
  { name: "signerTitle", label: "Chức danh người ký", autoComplete: "organization-title" },
] as const;

/** Who signs for the company, as it will stand under the signature. */
export function ContractSignerFields({
  register,
  errors,
}: {
  register: (
    name: "signerName" | "signerTitle",
  ) => UseFormRegisterReturn<"signerName" | "signerTitle">;
  errors: FieldErrors<{ signerName: string; signerTitle: string }>;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {FIELDS.map(({ name, label, autoComplete }) => (
        <div className="space-y-1.5" key={name}>
          <Label htmlFor={name}>{label}</Label>
          <Input
            id={name}
            maxLength={200}
            autoComplete={autoComplete}
            aria-invalid={Boolean(errors[name])}
            aria-describedby={errors[name] ? `${name}-error` : undefined}
            {...register(name)}
          />
          {errors[name] ? (
            <p id={`${name}-error`} role="alert" className="text-danger-ink text-note">
              {errors[name]?.message}
            </p>
          ) : null}
        </div>
      ))}
    </div>
  );
}
