"use client";

import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";

/**
 * The terms the customer accepts when sending a round (FE-02 §A8, BE `imageRightsConfirmed`, terms code
 * `IMAGE-RIGHTS/1`). ASSUMPTION (open question BE-3 #3): the BE has not published the exact wording yet; this one says
 * what the terms record - the customer owns or may use every image, logo and text, and answers for it.
 */
export const IMAGE_RIGHTS_TERMS = {
  code: "IMAGE-RIGHTS/1",
  text: "Tôi cam kết có quyền sử dụng mọi hình ảnh, logo và chữ trong các bản thiết kế này, và chịu trách nhiệm nếu chúng vi phạm quyền của người khác.",
} as const;

/** The required tick before "Gửi duyệt": the round is refused (400 `imageRightsConfirmed`) without it. */
export function ImageRightsConsent({
  checked,
  onChange,
  id,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  id: string;
}) {
  return (
    <div className="border-border-default flex items-start gap-3 rounded-[var(--r-md)] border p-3">
      <Checkbox
        id={id}
        checked={checked}
        onCheckedChange={(next) => onChange(next === true)}
        className="mt-0.5"
      />
      <Label htmlFor={id} className="text-ink-primary text-sm leading-relaxed font-normal">
        {IMAGE_RIGHTS_TERMS.text}
      </Label>
    </div>
  );
}
