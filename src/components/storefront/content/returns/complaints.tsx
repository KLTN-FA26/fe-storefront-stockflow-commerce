import { RETURNS } from "@/content/pages/returns";
import { cn } from "@/lib/cn";

import { contentContainer, UpdatedLine } from "../page-frame";
import { RichText } from "../rich-text";

import type { ReactNode } from "react";

const columns =
  "grid grid-cols-[calc(26*var(--u))_calc(50*var(--u))] items-baseline justify-between scroll-mt-[calc(var(--header-h)+2rem)]";

/** Where a complaint goes and when it is answered; and the one case that needs no request at all. */
export function Complaints({ phone }: { phone: ReactNode }) {
  const { complaints, failed, updated } = RETURNS;
  return (
    <div className={cn(contentContainer, "pt-[calc(4*var(--u))] pb-12")}>
      <section id={complaints.id} aria-labelledby={`${complaints.id}-title`} className={columns}>
        <h2 id={`${complaints.id}-title`} className="heading-page text-chapter">
          {complaints.title}
        </h2>
        <div>
          <p className="text-section text-pretty">
            <RichText text={complaints.lead} />
          </p>
          <dl className="mt-[calc(2.4*var(--u))] grid grid-cols-2 gap-x-[calc(3*var(--u))]">
            {complaints.aims.map(({ value, label }) => (
              <div key={value} className="flex flex-col-reverse justify-end">
                <dt className="text-read text-pretty">{label}</dt>
                <dd className="heading-page text-chapter tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="text-read mt-[calc(1.6*var(--u))] [[data-session=customer]_&]:hidden">
            {complaints.others} {phone}.
          </p>
        </div>
      </section>
      <section
        id={failed.id}
        className={cn(
          "border-ink-primary mt-[calc(4*var(--u))] border-t-2 pt-[calc(1.2*var(--u))]",
          columns,
        )}
      >
        <h2 className="heading-page text-section">{failed.title}</h2>
        <p className="text-lead">
          <RichText text={failed.text} />
        </p>
      </section>
      <UpdatedLine date={updated} className="mt-[calc(3*var(--u))]" />
    </div>
  );
}
