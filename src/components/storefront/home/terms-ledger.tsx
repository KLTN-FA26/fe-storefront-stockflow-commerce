import Link from "next/link";

import { TERMS_LEDGER } from "./data/landing-facts";
import { LandingSection, SectionLead, SectionTitle } from "./section";

/**
 * Section 7: the contract's default figures as a ledger - the figure, what it is, where it is explained. No cards and
 * no picture: between two photographs the figures are the picture. The heading stays while the rows go by.
 */
export function TermsLedger() {
  return (
    <LandingSection labelledBy="terms-title">
      <div className="grid grid-cols-12 gap-x-6">
        <div className="col-span-4">
          <div className="sticky top-[calc(var(--header-h,0px)+3rem)]">
            <SectionTitle id="terms-title">Những con số có sẵn trong hợp đồng</SectionTitle>
            <SectionLead className="mt-5 max-w-[24rem]">
              Đây là mức mặc định. Hợp đồng của bạn ghi con số áp dụng cho đơn của bạn.
            </SectionLead>
          </div>
        </div>
        <dl className="border-border-default col-span-8 border-t">
          {TERMS_LEDGER.map((row) => (
            <div
              key={row.text}
              className="border-border-default grid grid-cols-8 items-center gap-x-6 border-b py-5"
            >
              <dt className="font-display col-span-3 text-[3.75rem] leading-[1.15] font-bold whitespace-nowrap tabular-nums">
                {row.figure}
                {row.unit ? (
                  <span className="text-ink-secondary ml-3 text-xl font-semibold">{row.unit}</span>
                ) : null}
              </dt>
              <dd className="text-ink-secondary col-span-4 text-[1.0625rem] leading-7 text-pretty">
                {row.text}
              </dd>
              <dd className="text-right">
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
      </div>
    </LandingSection>
  );
}
