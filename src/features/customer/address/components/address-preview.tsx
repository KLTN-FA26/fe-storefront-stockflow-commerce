"use client";

import { useWatch, type DeepPartialSkipArrayKey, type UseFormReturn } from "react-hook-form";

import { ADDRESS_TYPE_LABELS } from "../selectors";
import type { AddressFormInput, AddressFormValues } from "../types";
import { AddressLabel } from "./address-label";

/** An address on its own sheet, or the ruled sheet it will be written on. For the eyes only: what it says stands elsewhere. */
export function LabelPaper({ address }: { address: DeepPartialSkipArrayKey<AddressFormInput> }) {
  const { type = "SHIPPING", defaultAddress } = address;
  return (
    <div
      aria-hidden="true"
      data-sheet=""
      className="bg-bg-surface text-ink-primary shadow-[var(--sh-leaf)]"
    >
      <AddressLabel
        heading="p"
        address={{
          recipientName: address.recipientName ?? "",
          phone: address.phone ?? "",
          line1: address.line1 ?? "",
          line2: address.line2,
          wardName: address.wardName ?? "",
          provinceName: address.provinceName ?? "",
          postalCode: address.postalCode,
        }}
        head={
          <span className="text-note font-semibold">
            {ADDRESS_TYPE_LABELS[type]}
            {defaultAddress ? ", mặc định" : null}
          </span>
        }
      />
    </div>
  );
}

/**
 * The address as it will lie in the book, written while one types: a wrong ward or a missing floor is seen here before it
 * is saved.
 */
export function AddressPreview({
  form,
}: {
  form: UseFormReturn<AddressFormInput, unknown, AddressFormValues>;
}) {
  return <LabelPaper address={useWatch({ control: form.control })} />;
}
