"use client";

import { useId } from "react";

import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

/** A choice of the "Xóa nền ảnh" dialog: what it is, when to change it, and its switch. */
export function CutoutSwitch({
  label,
  hint,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  hint: string;
  checked: boolean;
  disabled: boolean;
  onChange: (checked: boolean) => void;
}) {
  const id = useId();
  return (
    <Label
      htmlFor={id}
      className="flex min-h-11 cursor-pointer items-center justify-between gap-3 font-normal"
    >
      <span className="flex flex-col gap-0.5">
        <span className="text-sm">{label}</span>
        <span className="text-ink-tertiary text-xs">{hint}</span>
      </span>
      <Switch id={id} checked={checked} disabled={disabled} onCheckedChange={onChange} />
    </Label>
  );
}
