"use client";

import { useRef } from "react";
import { useWatch, type UseFormReturn } from "react-hook-form";

import { ADDRESS_LINE1_FIELD } from "../labels";
import { useAddressPlaceLookup } from "../queries";
import { GEO_FIELDS } from "../schemas";
import { placeToGeoPoint } from "../selectors";
import type { AddressFormInput, AddressFormValues, AddressSuggestion } from "../types";
import { useRegionPrefill } from "../use-region-prefill";
import { AddressAutocomplete } from "./address-autocomplete";

type AddressForm = UseFormReturn<AddressFormInput, unknown, AddressFormValues>;

/**
 * The street field (`line1`) with Goong suggestions, wired to the address form (kltn-docs 18 BR-13):
 *  - picking a suggestion fills line1 with its text and keeps its point (latitude, longitude, GOONG) when
 *    the place has one; a 204 / failed place keeps the text without a point, silently;
 *  - editing the text afterwards clears the point (it is no longer the place picked on the map);
 *  - typing by hand is always allowed, and a missing point never blocks saving.
 */
export function AddressLine1Field({ form }: { form: AddressForm }) {
  const { control, register, setValue, getValues, formState } = form;
  const [line1, latitude, longitude] = useWatch({
    control,
    name: ["line1", "latitude", "longitude"],
  });
  const lookupPlace = useAddressPlaceLookup();
  const prefillRegion = useRegionPrefill(form);
  // Bumped by every edit and pick: a place answering after either belongs to a text no longer there.
  const lastChange = useRef(0);

  const clearPoint = () => {
    for (const field of GEO_FIELDS) {
      if (getValues(field) !== undefined) setValue(field, undefined, { shouldDirty: true });
    }
  };

  const registration = register("line1");

  const pick = async (suggestion: AddressSuggestion) => {
    const change = ++lastChange.current;
    clearPoint();
    setValue("line1", suggestion.description, { shouldDirty: true, shouldValidate: true });
    const place = await lookupPlace(suggestion.placeId);
    if (change !== lastChange.current) return;
    const point = placeToGeoPoint(place);
    if (point) {
      setValue("latitude", point.latitude, { shouldDirty: true });
      setValue("longitude", point.longitude, { shouldDirty: true });
      setValue("geoSource", point.geoSource, { shouldDirty: true });
    }
    if (place) prefillRegion(place);
  };

  return (
    <div className="sm:col-span-2">
      <AddressAutocomplete
        id="line1"
        label={ADDRESS_LINE1_FIELD.label}
        placeholder={ADDRESS_LINE1_FIELD.placeholder}
        value={line1}
        registration={{
          ...registration,
          onChange: (event) => {
            lastChange.current += 1;
            clearPoint();
            return registration.onChange(event);
          },
        }}
        located={latitude !== undefined && longitude !== undefined}
        error={formState.errors.line1?.message}
        onPick={(suggestion) => void pick(suggestion)}
      />
    </div>
  );
}
