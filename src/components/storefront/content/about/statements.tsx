import { onTone } from "@/constants/tones";
import { ABOUT } from "@/content/pages/about";
import { cn } from "@/lib/cn";

import { emsOf } from "../../ems";
import { IntentLink } from "../../intent-link";
import { contentContainer, UpdatedLine } from "../page-frame";

/** What `heading-page` takes from between two letters. */
const TRACKING = 0.015;
const [WIDEST] = ABOUT.made.lines;

const anchor = "scroll-mt-[calc(var(--header-h)+2rem)]";

function More({ href, label }: { href: string; label: string }) {
  return (
    <IntentLink href={href} className="m-link underline decoration-1 underline-offset-[0.2em]">
      {label}
    </IntentLink>
  );
}

/**
 * What a customer should know of the company, on the ink of the sheet above: where it prints, set as large as the
 * column lets its longer line be, and under it, side by side, who brings the goods and whom to speak to.
 */
export function Statements() {
  const { made, served, updated } = ABOUT;
  return (
    <div data-head="tried" {...onTone("tried")} className="bg-bg-surface text-ink-primary">
      <div
        className={cn(
          contentContainer,
          "page-screen flex flex-col justify-between gap-y-10 pt-10 pb-10",
        )}
      >
        <section id={made.id} className={anchor}>
          <h2
            className="heading-page -ml-[0.055em] text-[length:calc(80*var(--u)/var(--wide))] leading-[1.08] whitespace-nowrap"
            style={{
              ["--wide" as string]: (emsOf(WIDEST) - TRACKING * WIDEST.length).toFixed(2),
            }}
          >
            {made.lines[0]} <span className="block">{made.lines[1]}</span>
          </h2>
          <p className="text-lead mt-6 max-w-[calc(52*var(--u))] text-pretty">
            {made.detail} <More {...made.link} />
          </p>
        </section>
        <div className="grid grid-cols-2 gap-x-[calc(4*var(--u))]">
          {served.map(({ id, text, detail, link }) => (
            <section key={id} id={id} className={anchor}>
              <h2 className="heading-page text-section">{text}</h2>
              <p className="text-read mt-2 text-pretty">
                {detail} {link ? <More {...link} /> : null}
              </p>
            </section>
          ))}
        </div>
        <UpdatedLine date={updated} />
      </div>
    </div>
  );
}
