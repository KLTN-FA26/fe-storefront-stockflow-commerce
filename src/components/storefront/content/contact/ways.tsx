import { APP_ROUTES, CHAT_WITH_SALES, OPEN_ACCOUNT_LABEL, STORE_ROUTES } from "@/constants";
import { loginUrl } from "@/lib/auth/safe-next";
import { CONTACT } from "@/content/pages/contact";

import { cta } from "../../cta";
import { IntentLink } from "../../intent-link";
import { CustomerOnly, VisitorOnly } from "../../shell/session-view";
import { Unbroken, withUnits } from "../unbroken";

import type { ReactNode } from "react";

function Way({ title, text, children }: { title: string; text: ReactNode; children: ReactNode }) {
  return (
    <section className="border-border-default flex items-center justify-between gap-x-8 border-t pt-5">
      <div>
        <h2 className="heading-page-small">{title}</h2>
        <p className="text-support text-ink-secondary mt-1 text-pretty">{text}</p>
      </div>
      {children}
    </section>
  );
}

/** The way in besides the telephone: the chat for a customer, an account for whoever is none yet. */
export function Ways() {
  const { account, signIn, chat } = CONTACT;
  return (
    <div className="grid content-end">
      <VisitorOnly>
        <Way title={account.title} text={<Unbroken text={account.text} />}>
          <IntentLink href={APP_ROUTES.openAccount} className={cta({ size: "screen" })}>
            {OPEN_ACCOUNT_LABEL}
          </IntentLink>
        </Way>
        <p className="text-note text-ink-secondary mt-4">
          {signIn.before}{" "}
          <IntentLink
            href={loginUrl(STORE_ROUTES.chat.list)}
            className="m-link text-ink-primary rounded-[var(--r-sm)] underline decoration-1 underline-offset-[0.2em]"
          >
            {signIn.link}
          </IntentLink>{" "}
          {signIn.after}
        </p>
      </VisitorOnly>
      <CustomerOnly>
        {/* Which of the two is said the clock around them decides, as it does the lamp. */}
        <Way
          title={chat.title}
          text={
            <>
              <span className="group-data-[hours=out]/clock:hidden">
                <Unbroken text={withUnits(chat.text)} />
              </span>
              <span className="hidden group-data-[hours=out]/clock:inline">{chat.after}</span>
            </>
          }
        >
          <IntentLink href={STORE_ROUTES.chat.list} className={cta({ size: "screen" })}>
            {CHAT_WITH_SALES}
          </IntentLink>
        </Way>
      </CustomerOnly>
    </div>
  );
}
