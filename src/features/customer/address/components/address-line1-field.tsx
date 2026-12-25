"use client";

import { useRef } from "react";
import { useWatch, type UseFormReturn } from "react-hook-form";

import { LocationMap, useMapKey, type MapPoint } from "@/components/shared";

import { ADDRESS_GEO_LABELS, ADDRESS_LINE1_FIELD } from "../labels";
import { useAddressPlaceLookup } from "../queries";
import { GEO_FIELDS } from "../schemas";
import { pinToGeoPoint, placeToGeoPoint } from "../selectors";
import type { AddressFormInput, AddressFormValues, AddressSuggestion, GeoPoint } from "../types";
import { useRegionPrefill } from "../use-region-prefill";
import { AddressAutocomplete } from "./address-autocomplete";

type AddressForm = UseFormReturn<AddressFormInput, unknown, AddressFormValues>;

/**
 * The street field (`line1`) with Goong suggestions, wired to the address form (kltn-docs 18 BR-13):
 *  - picking a suggestion fills line1 with its text and keeps its point (latitude, longitude, GOONG) when
 *    the place has one; a 204 / failed place keeps the text without a point, silently;
 *  - a SHIPPING address always has the map (flow audit 2026-12-05): with a point it shows the pin, without one it
 *    shows Vietnam; tapping the map or dragging the pin keeps the new spot (PIN) — moving it is never needed;
 *    a BILLING address has no map (nothing is delivered there);
 *  - editing the text afterwards clears the point (it is no longer the place picked on the map);
 *  - typing by hand is always allowed, and a missing point never blocks saving.
 */
export function AddressLine1Field({ form }: { form: AddressForm }) {
  const { control, register, setValue, getValues, formState } = form;
  const [line1, latitude, longitude, type] = useWatch({
    control,
    name: ["line1", "latitude", "longitude", "type"],
  });
  const located = latitude !== undefined && longitude !== undefined;
  // Flow audit 2026-12-05: only a shipping address needs its spot on the map (the distance fee is priced from it).
  const mapKey = useMapKey();
  const withMap = type === "SHIPPING" && mapKey !== "";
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

  const setPoint = (point: GeoPoint) => {
    setValue("latitude", point.latitude, { shouldDirty: true });
    setValue("longitude", point.longitude, { shouldDirty: true });
    setValue("geoSource", point.geoSource, { shouldDirty: true });
  };

  // A dragged pin replaces the point; a place still answering for the earlier pick must not undo it.
  const movePin = ({ latitude: lat, longitude: lng }: MapPoint) => {
    const point = pinToGeoPoint(lat, lng);
    if (!point) return false;
    lastChange.current += 1;
    setPoint(point);
    return true;
  };

  const pick = async (suggestion: AddressSuggestion) => {
    const change = ++lastChange.current;
    clearPoint();
    setValue("line1", suggestion.description, { shouldDirty: true, shouldValidate: true });
    const [province, ward] = getValues(["provinceCode", "wardCode"]);
    const place = await lookupPlace(suggestion.placeId);
    if (change !== lastChange.current) return;
    // A manual region change while lookup was pending also invalidates the picked place.
    if (province !== getValues("provinceCode") || ward !== getValues("wardCode")) return;
    const point = placeToGeoPoint(place);
    if (point) setPoint(point);
    if (place) prefillRegion(place);
  };

  return (
    <div className="space-y-3 sm:col-span-2">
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
        located={located}
        error={formState.errors.line1?.message}
        onPick={(suggestion) => void pick(suggestion)}
      />
      {withMap && (
        <div className="space-y-2">
          <LocationMap
            point={
              latitude !== undefined && longitude !== undefined ? { latitude, longitude } : null
            }
            draggable
            onPinMove={movePin}
          />
          <p className="text-note text-ink-secondary">{ADDRESS_GEO_LABELS.mapHint}</p>
        </div>
      )}
    </div>
  );
}
