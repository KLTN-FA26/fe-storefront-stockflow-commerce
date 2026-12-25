import { getImageProps } from "next/image";

import { CONTACT } from "@/content/pages/contact";

import { ByTheClock, HoursState } from "./contact/by-the-clock";
import { Desk } from "./contact/desk";
import { Ways } from "./contact/ways";
import { Opening } from "./opening";
import { PageEnding } from "./page-ending";

import type { ReactNode } from "react";

const { lit, out, sizes } = CONTACT.picture;
const sizesOf = (src: string) => getImageProps({ src, alt: "", fill: true, sizes }).props.srcSet;
const PICTURES = { in: sizesOf(lit), out: sizesOf(out), sizes };

/**
 * The contact page is one window: the company's telephone as large as its half allows, when it is answered, and the
 * one other way in. Beside it a desk before the workshop's window, whose lamp is lit during the working hours and out
 * after them; the cup on it carries what the visitor tried. The number and the address come from the back end.
 */
export function ContactPage({ phone, address }: { phone: ReactNode; address: ReactNode }) {
  const { title, hours } = CONTACT;
  return (
    <ByTheClock
      pictures={PICTURES}
      data-ground="slate"
      className="group/clock bg-bg-surface text-ink-primary"
    >
      <Opening
        tone="slate"
        className="grid grid-cols-12 gap-x-6 py-10"
        behind={
          <Desk className="absolute inset-y-0 right-0 left-[calc(50%-var(--page-w)/2+var(--page-x)+(var(--page-w)-2*var(--page-x)+1.5rem)*5/12)]" />
        }
      >
        <div className="col-span-5 grid grid-rows-[auto_minmax(2.5rem,1fr)_auto_minmax(2.5rem,2fr)_auto] pr-5">
          <h1 className="heading-page text-chapter">{title}</h1>
          <div className="row-start-3">
            <HoursState className="text-section font-semibold" />
            <p className="text-read text-ink-secondary">{hours.written}</p>
            <div className="mt-6">{phone}</div>
          </div>
          <div className="row-start-5">
            <Ways />
            <div className="text-support mt-8">{address}</div>
          </div>
        </div>
      </Opening>
      <PageEnding from="contact" />
    </ByTheClock>
  );
}
