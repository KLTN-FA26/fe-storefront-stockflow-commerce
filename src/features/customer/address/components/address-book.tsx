"use client";

import { useState } from "react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { STORE_ROUTES } from "@/constants";
import { cn } from "@/lib/cn";

import { sheet } from "../../shared/sheet";
import { ADDRESS_TYPE_LABELS, groupAddressesByType } from "../selectors";
import type { CustomerAddressDto } from "../types";
import { AddressLabel } from "./address-label";
import { DeleteAddressDialog } from "./delete-address-dialog";

/** Three to a row on a desk, by the width of the page itself: two kinds of addresses then share a row when they fit. */
export const labelRoom =
  "w-full @[42rem]:w-[calc((100cqw-2.1rem)/2)] @[64rem]:w-[calc((100cqw-4.1rem)/3)]";
export const labelRow = "flex flex-wrap items-stretch gap-8";

interface AddressBookProps {
  addresses: readonly CustomerAddressDto[];
  onDelete: (addressId: string) => void;
  onSetDefault: (addressId: string) => void;
  /** Disables row actions while a delete/set-default request is in flight. */
  busy?: boolean;
}

export function AddressBook({ addresses, onDelete, onSetDefault, busy = false }: AddressBookProps) {
  const [toDelete, setToDelete] = useState<CustomerAddressDto | null>(null);

  return (
    <>
      <div className="@container">
        <div className="flex flex-wrap gap-x-8 gap-y-12">
          {groupAddressesByType(addresses).map(({ type, items }) => (
            <section key={type} aria-labelledby={`address-group-${type}`} className="flex flex-col">
              <h2 id={`address-group-${type}`} className="text-sub mb-4 font-semibold">
                {ADDRESS_TYPE_LABELS[type]}
              </h2>
              <ul className={cn("flex-1", labelRow)}>
                {items.map((address) => (
                  <li key={address.addressId} className={cn("flex", labelRoom)}>
                    <SavedAddress
                      address={address}
                      busy={busy}
                      onDelete={() => setToDelete(address)}
                      onSetDefault={() => onSetDefault(address.addressId)}
                    />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>

      <DeleteAddressDialog
        address={toDelete}
        book={addresses}
        onClose={() => setToDelete(null)}
        onDelete={onDelete}
      />
    </>
  );
}

/** One address of the book. The default of its kind lies on top as a sheet; its mark and the way to it share one place. */
function SavedAddress({
  address,
  busy,
  onDelete,
  onSetDefault,
}: {
  address: CustomerAddressDto;
  busy: boolean;
  onDelete: () => void;
  onSetDefault: () => void;
}) {
  const { defaultAddress, recipientName, addressId } = address;
  return (
    <article
      {...(defaultAddress ? sheet : {})}
      className={cn(
        "text-ink-primary flex w-full",
        defaultAddress ? "bg-bg-surface shadow-[var(--sh-leaf)]" : "bg-bg-subtle",
      )}
    >
      <AddressLabel
        className="w-full"
        address={address}
        head={
          defaultAddress ? (
            <span className="text-note font-semibold">Địa chỉ mặc định</span>
          ) : (
            <Button
              type="button"
              variant="link"
              disabled={busy}
              aria-label={`Đặt địa chỉ của ${recipientName} làm mặc định`}
              onClick={onSetDefault}
            >
              Đặt làm mặc định
            </Button>
          )
        }
        foot={
          <div className="border-border-default flex gap-6 border-t pt-1">
            <Button asChild variant="link">
              <Link
                href={`${STORE_ROUTES.account.addresses}/${addressId}/edit`}
                aria-label={`Sửa địa chỉ của ${recipientName}`}
              >
                Sửa
              </Link>
            </Button>
            <Button
              type="button"
              variant="link"
              disabled={busy}
              aria-label={`Xóa địa chỉ của ${recipientName}`}
              onClick={onDelete}
            >
              Xóa
            </Button>
          </div>
        }
      />
    </article>
  );
}
