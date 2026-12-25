import { RETURNS } from "@/content/pages/returns";
import { cn } from "@/lib/cn";

import { IntentLink } from "../intent-link";
import { CustomerOnly, VisitorOnly } from "../shell/session-view";
import { Opening, openingTitle, paperButton } from "./opening";
import { PageEnding } from "./page-ending";
import { Calendar } from "./returns/calendar";
import { Complaints } from "./returns/complaints";
import { Faults } from "./returns/faults";
import { ShortDelivery } from "./returns/short-delivery";
import { Steps } from "./returns/steps";
import { Warranty } from "./returns/warranty";
import { WayBack } from "./returns/way-back";
import { Unbroken } from "./unbroken";

import type { ReactNode } from "react";

/**
 * The returns page: until when, then for what, then how. The deadline is the picture of the page, and it is the
 * visitor's own; the other terms and the rules follow in the order a reader needs them. `phone` is the company's
 * telephone, for whoever has no account yet.
 */
export function ReturnsPage({ phone }: { phone: ReactNode }) {
  const { title, deadline } = RETURNS;
  const { id, lead, action, rules } = deadline;
  return (
    <div data-ground="brick" className="bg-bg-surface text-ink-primary">
      <Opening
        id={id}
        tone="brick"
        className="grid grid-cols-[calc(25*var(--u))_1fr] items-center gap-x-[calc(4*var(--u))] py-6"
      >
        <div>
          {/* In the low window under a customer's two rows of menu the column narrows: the title stays on two lines. */}
          <h1
            className={cn(
              openingTitle,
              "text-[length:min(var(--text-page-title),calc(4.8*var(--u)))] leading-(--text-page-title--line-height)",
            )}
          >
            {title}
          </h1>
          <p className="text-lead mt-5 text-pretty">{lead}</p>
          <IntentLink href={action.href} className={`${paperButton} mt-7`}>
            {action.label}
          </IntentLink>
          <VisitorOnly>
            <p className="text-support mt-3">{action.first.visitor}</p>
          </VisitorOnly>
          <CustomerOnly>
            <p className="text-support mt-3">{action.first.customer}</p>
          </CustomerOnly>
          <div className="text-support mt-9 space-y-2">
            {rules.map((rule) => (
              <p key={rule} className="text-pretty">
                <Unbroken text={rule} />
              </p>
            ))}
          </div>
        </div>
        <Calendar />
      </Opening>
      <Faults />
      <WayBack />
      <Steps />
      <ShortDelivery />
      <Warranty />
      <Complaints phone={phone} />
      <PageEnding from="returns" />
    </div>
  );
}
