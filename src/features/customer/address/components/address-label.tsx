import { cn } from "@/lib/cn";
import { formatPhone } from "@/lib/format/phone";

import { AddressText } from "../../shared/address-text";
import type { AddressFormInput } from "../types";
import type { ReactNode } from "react";

/** What a label shows of an address: a saved one, or one still being typed. */
export type LabelledAddress = Pick<
  AddressFormInput,
  "recipientName" | "phone" | "line1" | "wardName" | "provinceName"
> & { line2?: string | null | undefined; postalCode?: string | null | undefined };

/** A ruled line of the label nobody has written on yet, and what belongs there. */
const Blank = ({ children }: { children: string }) => (
  <span
    aria-hidden="true"
    className="border-border-default text-support text-ink-secondary block border-b py-1 font-normal"
  >
    {children}
  </span>
);

/**
 * An address as it is written on a parcel: who, their number, then the street, the floor, the ward and the province each
 * on its own line. `head` stands over the name, `foot` under the address.
 */
export function AddressLabel({
  address,
  head,
  foot,
  heading: Name = "h3",
  className,
}: {
  address: LabelledAddress;
  head?: ReactNode;
  foot?: ReactNode;
  heading?: "h3" | "p";
  className?: string;
}) {
  const region = [address.wardName, address.provinceName].filter(Boolean).join(", ");
  return (
    <div className={cn("flex min-h-[19rem] flex-col px-7 pt-4 pb-4 break-words", className)}>
      <div className="flex min-h-11 items-center">{head}</div>
      <Name className="text-sub font-semibold text-balance">
        {address.recipientName || <Blank>Người nhận</Blank>}
      </Name>
      <p className="text-support tabular-nums">
        {address.phone ? formatPhone(address.phone) : <Blank>Số điện thoại</Blank>}
      </p>
      <address className="text-support mt-3 not-italic">
        <span className="block">{address.line1 || <Blank>Số nhà, tên đường</Blank>}</span>
        {address.line2 ? <span className="block">{address.line2}</span> : null}
        <span className="block tabular-nums">
          {region ? (
            <>
              <AddressText>{region}</AddressText>
              {address.postalCode ? ` ${address.postalCode}` : null}
            </>
          ) : (
            <Blank>Phường/Xã, Tỉnh/Thành phố</Blank>
          )}
        </span>
      </address>
      {foot ? <div className="mt-auto pt-4">{foot}</div> : null}
    </div>
  );
}
