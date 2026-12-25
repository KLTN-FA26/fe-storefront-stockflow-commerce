"use client";

import Link from "next/link";

import { STORE_ROUTES } from "@/constants";
import { useSignedIn } from "@/lib/auth/use-signed-in";

import { useMyLegalProfile, type LegalProfile } from "../legal-profile";
import { AddressText } from "../shared/address-text";
import { textLink } from "../shared/links";

const LINES = [
  { key: "legalName", label: "Tên công ty" },
  { key: "taxCode", label: "Mã số thuế" },
  { key: "registeredAddress", label: "Địa chỉ" },
  { key: "invoiceEmail", label: "Email nhận" },
] as const satisfies readonly { key: keyof LegalProfile; label: string }[];

const line =
  "border-border-default grid grid-cols-[6.5rem_minmax(0,1fr)] gap-x-2.5 border-b py-2.5";

/**
 * Beside the invoices: what every one of them is made out to, so a wrong line is seen before the next is issued, and which
 * of the two files is which (kltn-docs 21 §4.3).
 */
export function InvoicePaper() {
  const signedIn = useSignedIn();
  const { data: profile, isPending } = useMyLegalProfile(signedIn === true);
  const lines = LINES.flatMap(({ key, label }) => {
    const value = profile?.[key]?.trim();
    return value ? [{ key, label, value }] : [];
  });
  return (
    <section
      aria-labelledby="invoice-paper-heading"
      data-sheet=""
      className="bg-bg-surface text-ink-primary text-note px-6 pt-5 pb-6 shadow-[var(--sh-leaf)]"
    >
      <h2 id="invoice-paper-heading" className="text-sub font-semibold">
        {isPending || lines.length > 0 ? "Thông tin xuất hóa đơn" : "Hóa đơn điện tử"}
      </h2>
      {isPending ? (
        <div aria-hidden="true" className="border-border-default mt-4 border-t">
          {LINES.map(({ key }) => (
            <div key={key} className={line}>
              <span className="bg-bg-muted h-5 rounded-[var(--r-sm)]" />
              <span className="bg-bg-muted h-5 rounded-[var(--r-sm)]" />
            </div>
          ))}
        </div>
      ) : lines.length > 0 ? (
        <dl className="border-border-default mt-4 border-t">
          {lines.map(({ key, label, value }) => (
            <div key={key} className={line}>
              <dt className="text-ink-secondary">{label}</dt>
              <dd className="font-semibold break-words tabular-nums">
                {key === "registeredAddress" ? <AddressText>{value}</AddressText> : value}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
      <p className="mt-3 text-pretty">
        Mỗi lần giao hàng thành công có một hóa đơn, số tiền đã gồm thuế GTGT. Bản XML có giá trị
        pháp lý, bản PDF để xem và in.
      </p>
      <p className="text-ink-secondary mt-2 text-pretty">
        Cần sửa thông tin trên hóa đơn, Quý khách{" "}
        <Link href={STORE_ROUTES.chat.new} className={textLink}>
          nhắn cho chúng tôi
        </Link>
        .
      </p>
    </section>
  );
}
