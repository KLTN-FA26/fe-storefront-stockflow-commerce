"use client";

import { RadioGroup } from "@/components/ui/radio-group";

import { layoutLabel, optionKey, orderTermsText } from "../print-labels";
import type { PrintOption } from "../print-option-schema";
import { RadioCard } from "./studio/radio-card";

/**
 * The print choices of a template as cards (FE-02 §A1, SF-2): the method's name, the layout, the note for the
 * customer, "Từ 1.000 cái · khoảng 5 ngày" (a part not declared is left out). One is picked at a time.
 */
export function PrintOptionCards({
  options,
  value,
  onChange,
  label,
}: {
  options: readonly PrintOption[];
  value: string | null;
  onChange: (option: PrintOption) => void;
  label: string;
}) {
  return (
    <RadioGroup
      aria-label={label}
      value={value ?? ""}
      onValueChange={(key) => {
        const picked = options.find((option) => optionKey(option) === key);
        if (picked) onChange(picked);
      }}
      className="grid gap-2"
    >
      {options.map((option) => {
        const key = optionKey(option);
        const terms = orderTermsText(option);
        return (
          <RadioCard
            key={key}
            value={key}
            chosen={value === key}
            className="flex flex-col gap-1 p-3"
          >
            <span className="text-ink-primary text-sm font-semibold">
              {option.methodName} · {layoutLabel(option.printLayout)}
            </span>
            {option.customerNote ? (
              <span className="text-ink-secondary text-sm">{option.customerNote}</span>
            ) : null}
            <span className="text-ink-tertiary text-xs">
              {[`Tối đa ${option.maxColours} màu`, terms].filter(Boolean).join(" · ")}
            </span>
          </RadioCard>
        );
      })}
    </RadioGroup>
  );
}
