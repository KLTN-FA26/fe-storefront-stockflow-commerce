import Image from "next/image";
import Link from "next/link";

import { cn } from "@/lib/cn";

import { TERMS_LEDGER } from "./data/landing-facts";
import { column, focusRing, LandingSection, SectionTitle } from "./section";
import css from "./terms-ledger.module.css";
import { serif } from "./type";

/**
 * The contract's default figures beside the contract itself: the one a buyer asks about first as large as it goes, the
 * others under it, smaller by what they weigh. Those a stage of the journey already tells (how long a quote holds, the
 * days to sign, the free samples) are not told again.
 */
export function TermsLedger() {
  return (
    <LandingSection labelledBy="terms-title" className="bg-ground-wine text-stock-paper">
      <div className={cn(column, css.scene)}>
        <div className={css.sheet} aria-hidden="true">
          <Image
            src="/landing/docs/contract-signed.webp"
            alt=""
            fill
            sizes="(min-height: 60rem) 48rem, 34rem"
          />
        </div>
        <div className={css.words}>
          <SectionTitle id="terms-title">Con số ghi trong hợp đồng</SectionTitle>
          <dl className={css.figures}>
            {TERMS_LEDGER.map((row) => (
              <div key={row.text}>
                <dt className={serif.className}>
                  {row.figure}
                  {row.unit ? <span>{row.unit}</span> : null}
                </dt>
                <dd>
                  {row.text}{" "}
                  <Link href={row.href} className={focusRing}>
                    {row.linkLabel}
                  </Link>
                </dd>
              </div>
            ))}
          </dl>
          <p className={css.default}>
            Đây là mức mặc định. Hợp đồng của bạn ghi mức áp dụng cho đơn của bạn.
          </p>
        </div>
      </div>
    </LandingSection>
  );
}
