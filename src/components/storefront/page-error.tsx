"use client";

import { onTone } from "@/constants/tones";
import { cn } from "@/lib/cn";

import { contentContainer } from "./content/page-frame";
import { cta } from "./cta";
import { IntentLink } from "./intent-link";

/**
 * What stands in a public page's place when it could not be drawn, inside the site's own header and footer. It says so
 * and offers the two ways on; what went wrong is the log's, never the visitor's.
 */
export function PageError({ retry }: { retry: () => void }) {
  return (
    <section
      role="alert"
      data-fluid=""
      data-head="coffee"
      {...onTone("coffee")}
      className="page-screen bg-bg-surface text-ink-primary grid"
    >
      <div className={cn(contentContainer, "flex flex-col justify-center")}>
        <h1 className="heading-page text-page-title">Trang chưa tải được</h1>
        <p className="text-lead mt-4">Quý khách tải lại trang, hoặc quay lại sau ít phút.</p>
        <div className="mt-9 flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={retry}
            className={cn(cta({ size: "screen" }), "cursor-pointer")}
          >
            Tải lại
          </button>
          <IntentLink href="/" className={cta({ size: "screen", look: "outline" })}>
            Về trang chủ
          </IntentLink>
        </div>
      </div>
    </section>
  );
}
