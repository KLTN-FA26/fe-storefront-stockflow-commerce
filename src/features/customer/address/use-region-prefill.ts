"use client";

import { useEffect, useRef } from "react";
import { useWatch, type UseFormReturn } from "react-hook-form";

import { useVietnamAddresses, type AddressOption } from "@/hooks/use-vietnam-addresses";

import { matchSingleOption } from "./selectors";
import type { AddressFormInput, AddressFormValues, AddressPlace } from "./types";

type AddressForm = UseFormReturn<AddressFormInput, unknown, AddressFormValues>;

const DIRTY = { shouldDirty: true, shouldValidate: true } as const;

function selectSingleWard(
  setValue: AddressForm["setValue"],
  wards: readonly AddressOption[],
  name: string,
) {
  const ward = matchSingleOption(wards, name);
  if (!ward) return;
  setValue("wardCode", ward.value, DIRTY);
  setValue("wardName", ward.label, DIRTY);
}

/**
 * Pre-selects the province, then the ward, from a picked suggestion's place (kltn-docs 18 BR-13): each only
 * when Goong's name equals exactly one entry of the list already loaded (`matchSingleOption`); otherwise the
 * selects stay as they are. The ward waits for the matched province's ward list. Client-only (hooks), so it
 * stays out of the feature barrel. Shares the cached lists of `AddressRegionFields`.
 */
export function useRegionPrefill(form: AddressForm) {
  const { control, setValue } = form;
  const provinceCode = useWatch({ control, name: "provinceCode" });
  const { provinces, wards, loading } = useVietnamAddresses(provinceCode);
  // The ward to look for once the matched province's ward list is loaded.
  const pendingWard = useRef<{ provinceCode: string; name: string } | null>(null);

  useEffect(() => {
    const pending = pendingWard.current;
    if (!pending || loading) return;
    // The ward list answered (or the province changed meanwhile): this pick is settled either way.
    pendingWard.current = null;
    if (pending.provinceCode === provinceCode) selectSingleWard(setValue, wards, pending.name);
  }, [loading, provinceCode, wards, setValue]);

  return (place: Pick<AddressPlace, "provinceName" | "wardName">) => {
    const province = matchSingleOption(provinces, place.provinceName);
    if (!province) return;
    if (province.value !== provinceCode) {
      setValue("wardCode", "", { shouldDirty: true });
      setValue("wardName", "", { shouldDirty: true });
      setValue("provinceCode", province.value, DIRTY);
      setValue("provinceName", province.label, DIRTY);
    }
    if (!place.wardName) return;
    // Same province with its wards on screen: match now; otherwise once its ward list arrives.
    if (province.value === provinceCode && !loading)
      selectSingleWard(setValue, wards, place.wardName);
    else pendingWard.current = { provinceCode: province.value, name: place.wardName };
  };
}
