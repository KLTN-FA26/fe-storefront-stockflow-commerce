"use client";

import Link from "next/link";

import { Facts, type Fact } from "@/components/storefront/desk/paper";
import { STORE_ROUTES } from "@/constants";

import { AddressText } from "../../shared/address-text";
import { textLink } from "../../shared/links";
import type { LegalProfile } from "../api";
import type { ReactNode } from "react";

const said = (value: string | null | undefined) => value?.trim() || null;

/** What the profile holds, in the order a contract names it; a field the BE left empty is not there. */
function facts(profile: LegalProfile): Fact[] {
  const line = (name: string, value: ReactNode, note?: string | null): Fact[] =>
    value
      ? [{ name, value: <span className="block text-balance">{value}</span>, note: note ?? null }]
      : [];
  const address = said(profile.registeredAddress);
  const account = [profile.bankName, profile.bankAccountNumber].map(said).filter(Boolean);
  return [
    ...line("Mã số thuế", said(profile.taxCode)),
    ...line("Địa chỉ đăng ký", address && <AddressText>{address}</AddressText>),
    ...line("Người đại diện", said(profile.representativeName), said(profile.representativeTitle)),
    ...line("Email nhận hóa đơn", said(profile.invoiceEmail)),
    ...line("Tài khoản ngân hàng", account.join(" ") || null, said(profile.bankAccountHolder)),
  ];
}

/**
 * The company as contracts and e-invoices name it (SF-UX-40), read only, so a wrong value is caught before a contract is
 * sent. Its name is the page's title; changing any of it is our work, asked for in the chat.
 */
export function LegalDetails({ profile }: { profile: LegalProfile }) {
  const shown = facts(profile);
  if (shown.length === 0) return null;
  return (
    <section aria-labelledby="legal-profile-heading">
      <h2 id="legal-profile-heading" className="text-sub flex min-h-11 items-center font-semibold">
        Thông tin pháp lý
      </h2>
      <Facts size="md" className="mt-4 flex-col gap-y-4" facts={shown} />
      <p className="text-note text-ink-secondary mt-5 max-w-[24em] text-pretty">
        Cần sửa, Quý khách{" "}
        <Link href={STORE_ROUTES.chat.new} className={textLink}>
          nhắn cho chúng tôi
        </Link>
        .
      </p>
    </section>
  );
}
