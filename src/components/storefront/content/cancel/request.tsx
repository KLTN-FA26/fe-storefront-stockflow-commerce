import Image from "next/image";

import { STORE_ROUTES } from "@/constants";
import { cn } from "@/lib/cn";
import { loginUrl } from "@/lib/auth/safe-next";
import { CANCELLATION } from "@/content/pages/cancellation";

import { cta } from "../../cta";
import { IntentLink } from "../../intent-link";
import { CustomerOnly, VisitorOnly } from "../../shell/session-view";
import { Buyer } from "../buyer";
import { contentContainer } from "../page-frame";
import { RichText } from "../rich-text";
import css from "./request.module.css";

/** A tick made with a pen, thin where it lands and where it leaves the paper. */
const TICK =
  "M.05 1.15C.25.95.45 1 .62 1.25.78 1.5.9 1.78 1 1.95 1.35 1.05 1.95.1 2.75-.62c.1-.08.23.02.15.14C2.2.4 1.6 1.35 1.22 2.42c-.07.2-.3.22-.4.02C.62 2.02.4 1.62.08 1.32 0 1.25 0 1.2.05 1.15Z";

/** How to ask: the request as a sheet that came folded in four, one line of it on each fold. */
export function Request() {
  const { id, title, text, orders, signIn, sheet } = CANCELLATION.request;
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="scroll-mt-[var(--header-h)] overflow-clip"
    >
      <div
        className={cn(
          contentContainer,
          "page-screen flex items-center justify-between py-[calc(2.6*var(--u))]",
        )}
      >
        <div className="w-[calc(28*var(--u))]">
          <h2 id={`${id}-title`} className="heading-page text-chapter">
            {title}
          </h2>
          {text.map((paragraph) => (
            <p key={paragraph} className="text-lead mt-[calc(1.4*var(--u))] text-pretty">
              <RichText text={paragraph} />
            </p>
          ))}
          <div className="mt-[calc(2*var(--u))]">
            <CustomerOnly>
              <IntentLink
                href={STORE_ROUTES.account.orders.list}
                className={cta({ size: "screen" })}
              >
                {orders}
              </IntentLink>
            </CustomerOnly>
            <VisitorOnly>
              <IntentLink
                href={loginUrl(STORE_ROUTES.account.orders.list)}
                className={cta({ size: "screen" })}
              >
                {signIn}
              </IntentLink>
            </VisitorOnly>
          </div>
        </div>
        <figure
          data-sheet=""
          aria-label={sheet.title}
          className={cn(css.sheet, "text-ink-primary")}
        >
          <Image
            src="/print/cancel-request.webp"
            alt=""
            width={1456}
            height={1131}
            // Sent as it was saved: encoded once more, a paper this pale falls into squares.
            unoptimized
            className={css.paper}
          />
          <div className={css.head}>
            <p className="heading-page text-section">{sheet.title}</p>
            <p className="text-sub">{sheet.sample}</p>
            <p className="text-support flex items-baseline gap-x-[calc(1*var(--u))]">
              {sheet.customer}
              <Buyer anybody={sheet.anybody} size={1.9} room={28} className="text-(--tried-ink)" />
            </p>
          </div>
          <ul className="contents">
            {sheet.reasons.map((reason, index) => (
              <li key={reason} className={cn(css.reason, "heading-page")}>
                <span aria-hidden="true" className={css.box}>
                  {index === 1 ? (
                    <svg viewBox="0 0 3 3" className={css.tick}>
                      <path fill="var(--tried-ink)" d={TICK} />
                    </svg>
                  ) : null}
                </span>
                {reason}
                {index === sheet.reasons.length - 1 ? (
                  <span className={cn(css.line, "text-support font-normal")}>{sheet.note}</span>
                ) : null}
              </li>
            ))}
          </ul>
        </figure>
      </div>
    </section>
  );
}
