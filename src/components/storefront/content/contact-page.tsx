import Image from "next/image";
import Link from "next/link";

import { APP_ROUTES, CHAT_WITH_SALES, OPEN_ACCOUNT_LABEL, STORE_ROUTES } from "@/constants";
import { cn } from "@/lib/cn";
import { CONTACT } from "@/content/pages/contact";

import { ContentSection } from "./content-section";
import { LampUp } from "./lamp-lit";
import { Opening, openingTitle, paperButton } from "./opening";
import { ClosingLinks, contentContainer } from "./page-frame";
import { withUnits } from "./unbroken";

import type { ReactNode } from "react";

/**
 * The contact page: one message, as large as the window, that says who answers, when and how soon. Whoever cannot
 * chat yet finds the way to an account under it. A lamp is turned up behind it as the page opens: somebody is in. Phone, e-mail and the company's details come from the back end.
 */
export function ContactPage({ channels, company }: { channels: ReactNode; company: ReactNode }) {
  const { title, chat, noAccount, picture } = CONTACT;
  return (
    <div data-ground="moss" className="bg-bg-surface text-ink-primary">
      <Opening
        ground="bg-ground-moss text-stock-paper [--accent:var(--stock-paper)]"
        className="grid grid-cols-12 content-between gap-x-6 py-10"
        behind={<LampUp />}
      >
        <h1 className={cn(openingTitle, "col-span-3")}>{title}</h1>
        <section
          aria-labelledby="co-tai-khoan"
          className="bg-stock-paper text-stock-ink relative col-span-9 rounded-[2.5rem] rounded-br-none px-[calc(3.5*var(--u))] pt-[calc(2.75*var(--u))] pb-[calc(2.5*var(--u))]"
        >
          <h2
            id="co-tai-khoan"
            className="heading-serif max-w-[calc(46*var(--u))] text-[length:calc(4.25*var(--u))] leading-[calc(4.875*var(--u))]"
          >
            {chat.title}
          </h2>
          <div className="mt-[calc(2*var(--u))] flex items-end justify-between gap-x-10">
            <div className="max-w-[32rem]">
              <p className="text-xl leading-8 font-semibold first-letter:uppercase">{chat.hours}</p>
              <p className="text-read mt-1 text-pretty">{withUnits(chat.goal)}</p>
            </div>
            <Link
              href={STORE_ROUTES.chat.list}
              className="bg-ground-moss text-stock-paper hover:bg-ground-moss-low focus-visible:ring-stock-ink inline-flex h-14 shrink-0 items-center rounded-full px-8 text-lg font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
            >
              {CHAT_WITH_SALES}
            </Link>
          </div>
          {/* The tail of the message, towards whoever is writing. */}
          <svg
            aria-hidden="true"
            viewBox="0 0 48 40"
            className="absolute top-full right-0 h-10 w-12"
          >
            <path d="M0 0H48V40Q36 12 0 0Z" fill="var(--stock-paper)" />
          </svg>
        </section>
        <section
          aria-labelledby="chua-co-tai-khoan"
          className="col-span-9 col-start-4 flex items-center justify-between gap-x-10 px-[calc(3.5*var(--u))] pt-12"
        >
          <div className="max-w-[34rem]">
            <h2 id="chua-co-tai-khoan" className="text-xl leading-8 font-semibold">
              {noAccount.title}
            </h2>
            <p className="text-read text-pretty">{noAccount.text}</p>
          </div>
          <Link href={APP_ROUTES.openAccount} className={cn(paperButton, "shrink-0")}>
            {OPEN_ACCOUNT_LABEL}
          </Link>
        </section>
      </Opening>
      <div data-stop="" className="page-screen flex flex-col justify-center">
        <div className={cn(contentContainer, "grid grid-cols-12 items-center gap-x-6 py-10")}>
          <div className="col-span-7 pr-8">
            <ContentSection id={CONTACT.channels.id} title={CONTACT.channels.title} plain>
              {channels}
            </ContentSection>
            <ContentSection id={CONTACT.company.id} title={CONTACT.company.title}>
              {company}
            </ContentSection>
          </div>
          <div className="relative col-span-5 aspect-[4/3]">
            <Image
              src={picture.src}
              alt={picture.alt}
              fill
              sizes="34rem"
              className="object-cover object-[25%_50%]"
            />
          </div>
        </div>
      </div>
      <ClosingLinks links={CONTACT.related} />
    </div>
  );
}
