"use client";

import { useWatch, type UseFormReturn } from "react-hook-form";

import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

import { FieldError } from "../../shared/field-error";
import { ADDRESS_TYPES, addressTypeSchema } from "../schemas";
import { ADDRESS_TYPE_LABELS } from "../selectors";
import type { AddressFormInput, AddressFormValues } from "../types";

type AddressForm = UseFormReturn<AddressFormInput, unknown, AddressFormValues>;

const option = "text-support flex min-h-11 cursor-pointer items-center gap-3";

/** SHIPPING / BILLING: BE keeps a separate default for each type. */
export function AddressTypeField({ form }: { form: AddressForm }) {
  const type = useWatch({ control: form.control, name: "type" });
  const error = form.formState.errors.type?.message;

  return (
    <fieldset>
      <legend className="text-note font-semibold">Dùng để</legend>
      <RadioGroup
        value={type}
        onValueChange={(value) =>
          form.setValue("type", addressTypeSchema.parse(value), { shouldDirty: true })
        }
        className="flex flex-wrap gap-x-10 gap-y-0"
        aria-invalid={!!error}
        aria-describedby={error ? "address-type-error" : undefined}
      >
        {ADDRESS_TYPES.map((value) => (
          <label key={value} className={option}>
            <RadioGroupItem value={value} />
            {ADDRESS_TYPE_LABELS[value]}
          </label>
        ))}
      </RadioGroup>
      <FieldError id="address-type-error" message={error} />
    </fieldset>
  );
}

/**
 * `locked` while editing the current default of the same type: BE keeps it default unless another default of that type
 * exists (Customer.updateAddress `mustRemainDefault`), so an untick would be silently ignored.
 */
export function DefaultAddressField({ form, locked }: { form: AddressForm; locked: boolean }) {
  const [type, defaultAddress] = useWatch({
    control: form.control,
    name: ["type", "defaultAddress"],
  });

  return (
    <div>
      <label className={option}>
        <Checkbox
          checked={locked || defaultAddress}
          disabled={locked}
          aria-describedby="default-address-hint"
          onCheckedChange={(checked) =>
            form.setValue("defaultAddress", checked === true, { shouldDirty: true })
          }
        />
        Đặt làm địa chỉ {ADDRESS_TYPE_LABELS[type].toLowerCase()} mặc định
      </label>
      <p id="default-address-hint" className="text-note text-ink-secondary pl-8 text-pretty">
        {locked
          ? "Đây đang là địa chỉ mặc định. Hãy chọn địa chỉ khác làm mặc định nếu Quý khách muốn đổi."
          : "Địa chỉ đầu tiên của mỗi loại tự động là mặc định."}
      </p>
    </div>
  );
}
