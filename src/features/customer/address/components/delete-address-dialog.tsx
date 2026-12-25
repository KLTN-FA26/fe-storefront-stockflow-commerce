"use client";

import { AddressText } from "../../shared/address-text";
import { AskDialog } from "../../shared/ask-dialog";
import { ADDRESS_TYPE_LABELS, formatAddressLine } from "../selectors";
import type { CustomerAddressDto } from "../types";

/** What the book does when a default goes: another of its kind takes its place (BE Customer.removeAddress). */
function whatFollows(address: CustomerAddressDto, book: readonly CustomerAddressDto[]): string {
  const kind = ADDRESS_TYPE_LABELS[address.type].toLowerCase();
  const others = book.filter(
    (one) => one.type === address.type && one.addressId !== address.addressId,
  );
  if (others.length === 0) return `Đây là địa chỉ ${kind} duy nhất trong sổ.`;
  if (!address.defaultAddress) return "";
  const next =
    others.length === 1 ? `địa chỉ của ${others[0]?.recipientName}` : `một địa chỉ ${kind} khác`;
  return `Đây là địa chỉ ${kind} mặc định. Sau khi xóa, ${next} trở thành mặc định.`;
}

export function DeleteAddressDialog({
  address,
  book,
  onClose,
  onDelete,
}: {
  /** The address asked about; null while nothing is. */
  address: CustomerAddressDto | null;
  book: readonly CustomerAddressDto[];
  onClose: () => void;
  onDelete: (addressId: string) => void;
}) {
  return (
    <AskDialog
      open={address !== null}
      onOpenChange={(open) => !open && onClose()}
      title="Xóa địa chỉ này?"
      confirm="Xóa địa chỉ"
      onConfirm={() => address && onDelete(address.addressId)}
    >
      {address ? (
        <>
          <p className="text-ink-primary">
            <span className="block font-semibold">{address.recipientName}</span>
            <AddressText>{formatAddressLine(address)}</AddressText>
          </p>
          <p>{whatFollows(address, book)} Địa chỉ đã xóa không lấy lại được.</p>
        </>
      ) : null}
    </AskDialog>
  );
}
