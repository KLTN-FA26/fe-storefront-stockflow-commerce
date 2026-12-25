import { PRIVACY } from "@/content/pages/privacy";

import { Opening, openingTitle } from "./opening";
import { PageEnding } from "./page-ending";
import { AccountData, Moments } from "./privacy/account-data";
import { BlackedOut } from "./privacy/blacked-out";
import { Letter } from "./privacy/letter";
import { Services } from "./privacy/services";
import { Unbroken } from "./unbroken";

/**
 * The privacy page: a letter that begins with what this very browser keeps, and lets the reader erase it. Then what an
 * account holds and what for, who else gets a part of it, and what is never shown.
 */
export function PrivacyPage() {
  const { title, letter } = PRIVACY;
  return (
    <div data-ground="coffee" className="bg-bg-surface text-ink-primary">
      <Opening
        tone="night"
        className="flex flex-col justify-between gap-y-[max(1.25rem,calc(1*var(--u)))] pt-[max(1.5rem,calc(2.1*var(--u)))] pb-[max(1.5rem,calc(1.9*var(--u)))]"
      >
        <h1 className={openingTitle}>
          <Unbroken text={title} />
        </h1>
        <Letter />
        <div className="text-read grid gap-x-[calc(6*var(--u))] gap-y-2 text-pretty lg:grid-cols-2">
          {letter.more.map((sentence) => (
            <p key={sentence}>{sentence}</p>
          ))}
        </div>
      </Opening>
      <AccountData />
      <Moments />
      <Services />
      <BlackedOut />
      <PageEnding from="privacy" />
    </div>
  );
}
