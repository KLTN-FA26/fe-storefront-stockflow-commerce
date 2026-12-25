"use client";

import Link from "next/link";
import { Controller } from "react-hook-form";

import { STORE_ROUTES } from "@/constants";
import { QUOTE_REQUEST_LABELS as L } from "@/constants/quote-request";
import { addressMapPoint } from "@/lib/domain/customer-address";

import { LocationMap } from "@/components/shared";
import { Notice } from "@/components/storefront/desk/notice";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { QuoteConflictFields } from "./quote-conflict-fields";
import { QuoteDestinationField } from "./quote-destination-field";
import { FIELD_ERROR } from "./quote-request-status";
import { SEPARATE_DESTINATION } from "../quote-options-rules";

import type { ProjectQuoteRequestInput } from "../types";
import type { QuotePreparation } from "./use-quote-preparation";

export function QuotePreparationFields({
  state,
  disabled = false,
  addressLocked = false,
  draft,
}: {
  state: QuotePreparation;
  disabled?: boolean;
  addressLocked?: boolean;
  /** What is typed now: a design already asked is asked about at once (UX round 3, K5). */
  draft?: ProjectQuoteRequestInput | undefined;
}) {
  const error = state.form.formState.errors.deliveryAddressId?.message;
  const shown = draft ? state.foresee(draft) : undefined;
  // The question is said with its choices, before any send, unless the send's notice says it.
  const askNow = shown !== undefined && shown.length > 0 && state.message !== L.alreadyAsked;
  // The chosen address on the map, when it has a point; the pin is moved in the address book only.
  const chosen = state.addresses.find((address) => address.addressId === state.addressId);
  return (
    <div className="grid gap-5">
      <QuoteDestinationField state={state} disabled={disabled} />
      {state.destination === SEPARATE_DESTINATION ? (
        <div className="grid gap-2">
          <Label htmlFor="quote-delivery-address">{L.address}</Label>
          <Controller
            control={state.form.control}
            name="deliveryAddressId"
            render={({ field }) => (
              <Select
                value={state.addressId}
                onValueChange={(value) => {
                  field.onChange(value);
                  state.form.clearErrors("deliveryAddressId");
                }}
                disabled={disabled || addressLocked || state.book.isLoading}
              >
                <SelectTrigger
                  ref={field.ref}
                  onBlur={field.onBlur}
                  id="quote-delivery-address"
                  className="min-h-11 w-full min-w-0 *:data-[slot=select-value]:block *:data-[slot=select-value]:min-w-0 *:data-[slot=select-value]:truncate"
                  aria-invalid={!!error}
                  aria-describedby={error ? "quote-address-error" : undefined}
                >
                  <SelectValue placeholder={L.defaultAddress} />
                </SelectTrigger>
                <SelectContent>
                  {state.addresses.map((address) => (
                    <SelectItem
                      key={address.addressId}
                      value={address.addressId}
                      className="min-h-11"
                    >
                      {[address.line1, address.wardName, address.provinceName].join(", ")}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
          <LocationMap point={chosen ? addressMapPoint(chosen) : null} />
          {error ? (
            <p id="quote-address-error" role="alert" className={FIELD_ERROR}>
              {error}
            </p>
          ) : null}
          {state.book.error ? (
            <Notice
              urgent
              retryLabel={L.retry}
              retrying={state.book.isFetching}
              onRetry={() => void state.book.refetch()}
            >
              {L.addressError}
            </Notice>
          ) : null}
          {!state.book.isLoading && !state.book.error && state.addresses.length === 0 ? (
            <p className="text-note">
              {L.noAddress}{" "}
              <Link
                href={STORE_ROUTES.account.addresses}
                className="font-semibold underline underline-offset-4"
              >
                {L.addAddress}
              </Link>
            </p>
          ) : null}
        </div>
      ) : null}
      {state.message ? (
        <p role="alert" className="text-note text-warning-ink font-semibold text-pretty">
          {state.message}
        </p>
      ) : null}
      {!state.message && state.options.isError ? (
        // Fail-open: quote-options could not be read; the ask can still be sent (BE checks it).
        <p className="text-note text-ink-secondary text-pretty">{L.optionsUnchecked}</p>
      ) : null}
      {askNow ? <p className="text-note font-semibold text-pretty">{L.alreadyAsked}</p> : null}
      <QuoteConflictFields state={state} disabled={disabled} shown={shown} />
    </div>
  );
}
