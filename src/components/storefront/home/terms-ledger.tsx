import Link from "next/link";

import { TERMS_LEDGER } from "./data/landing-facts";
import { LANDING_ASSETS } from "./data/landing-assets";
import { LandingSection, SectionLead, SectionPlate, SectionTitle } from "./section";

/** Section 7: the contract's default figures as a ledger - the figure, what it is, where it is explained. No cards. */
export function TermsLedger() {
  return (
    <LandingSection
      labelledBy="terms-title"
      plate={
        // The desk the contract was signed on: the sheet, the pen, the seal.
        <SectionPlate src={LANDING_ASSETS.P8.src} position="50% 62%">
          <SectionTitle id="terms-title">Những con số có sẵn trong hợp đồng</SectionTitle>
          <SectionLead className="mt-4 max-w-[34rem] text-white/80">
            Đây là mức mặc định. Hợp đồng của bạn ghi con số áp dụng cho đơn của bạn.
          </SectionLead>
        </SectionPlate>
      }
    >
      <dl className="border-border-default border-t">
        {TERMS_LEDGER.map((row) => (
          <div
            key={row.text}
            className="border-border-default grid grid-cols-12 items-baseline gap-x-6 border-b py-6"
          >
            <dt className="font-display col-span-3 text-[2.75rem] leading-[3rem] font-semibold tabular-nums">
              {row.figure}
            </dt>
            <dd className="text-ink-secondary col-span-7 text-[1.0625rem] leading-7">{row.text}</dd>
            <dd className="col-span-2 text-right">
              <Link
                href={row.href}
                className="text-accent focus-visible:ring-accent rounded-[var(--r-sm)] text-[0.9375rem] font-semibold underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:outline-none"
              >
                {row.linkLabel}
              </Link>
            </dd>
          </div>
        ))}
      </dl>
    </LandingSection>
  );
}
