import { ArrowRight } from "lucide-react";
import { Fragment } from "react";

import { APP_ROUTES } from "@/constants";
import { nextPage, SITE_PAGES, type SitePage, type SitePageKey } from "@/constants/site-pages";
import { onTone } from "@/constants/tones";
import { cn } from "@/lib/cn";

import { cta } from "../cta";
import { emsOf, flush, marginsOf } from "../ems";
import { IntentLink } from "../intent-link";
import { QuoteLink } from "../quote-link";
import { CustomerOnly, VisitorOnly } from "../shell/session-view";
import { contentContainer } from "./page-frame";

/** What `heading-page` takes from between two letters. */
const TRACKING = 0.015;

/** Where the last page leads somebody who is no customer yet: a long name, in two lines where the window is tall. */
const OPEN_ACCOUNT: SitePage & { lines: readonly string[] } = {
  href: APP_ROUTES.openAccount,
  label: "Mở tài khoản doanh nghiệp",
  lines: ["Mở tài khoản", "doanh nghiệp"],
  tone: "tried",
  says: "Báo giá và hợp đồng được lập trong tài khoản",
};

const wideOf = (text: string) => {
  const { left, right } = marginsOf(text);
  return emsOf(text) - TRACKING * text.length - left - right;
};

function Next({
  page,
  from,
}: {
  page: SitePage & { lines?: readonly string[] };
  from: SitePageKey;
}) {
  const lines = page.lines ?? [page.label];
  const also = [SITE_PAGES.contact, SITE_PAGES.faq].find(
    ({ href }) => href !== page.href && href !== SITE_PAGES[from].href,
  );
  return (
    <div
      data-head={page.tone}
      data-passage-field=""
      {...onTone(page.tone)}
      className="bg-bg-surface text-ink-primary relative grid"
    >
      <div
        className={cn(
          contentContainer,
          // The name's box may be a hair wider than its letters: it must not push the buttons past the column.
          "grid grid-cols-[minmax(0,1fr)] content-end gap-y-8 pt-8 pb-10",
        )}
      >
        {/* The whole field leads there; the buttons lie on it. */}
        <IntentLink
          href={page.href}
          data-passage=""
          className="group/next justify-self-start rounded-[var(--r-sm)] after:absolute after:inset-0 after:content-[''] lg:col-start-1 lg:row-start-1"
        >
          <span
            className="heading-page page-next block"
            data-lines={lines.length}
            style={{
              ["--wide" as string]: wideOf(page.label).toFixed(2),
              ["--widest" as string]: Math.max(...lines.map(wideOf)).toFixed(2),
            }}
          >
            {lines.map((line, index) => (
              <Fragment key={line}>
                {index > 0 ? " " : null}
                <span
                  className="m-reink inline-block whitespace-nowrap"
                  data-reink={line}
                  style={flush(line)}
                >
                  {line}
                </span>
              </Fragment>
            ))}
          </span>{" "}
          <span className="text-lead mt-8 flex min-h-13 items-center gap-x-3">
            {page.says}
            <ArrowRight
              aria-hidden="true"
              strokeWidth={1.75}
              className="size-6 shrink-0 transition-transform duration-300 group-hover/next:translate-x-2 group-focus-visible/next:translate-x-2"
            />
          </span>
        </IntentLink>
        <div className="relative flex flex-wrap gap-3 self-end justify-self-start lg:col-start-1 lg:row-start-1 lg:justify-self-end">
          {page === OPEN_ACCOUNT ? null : <QuoteLink className={cta({ size: "screen" })} />}
          {also ? (
            <IntentLink href={also.href} className={cta({ size: "screen", look: "outline" })}>
              {also.label}
            </IntentLink>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/**
 * The end of a page is the beginning of the next: its name as wide as the column, on the colour it opens on. Pressed,
 * that field grows into the page (shell/passage.tsx). With the footer under it, it is exactly one window more.
 */
export function PageEnding({ from }: { from: SitePageKey }) {
  const next = nextPage(from);
  return (
    <nav data-stop="" aria-label="Trang tiếp theo" className="page-closing grid">
      {next ? (
        <Next page={next} from={from} />
      ) : (
        <>
          <VisitorOnly>
            <Next page={OPEN_ACCOUNT} from={from} />
          </VisitorOnly>
          <CustomerOnly>
            <Next page={SITE_PAGES.products} from={from} />
          </CustomerOnly>
        </>
      )}
    </nav>
  );
}
