import Image from "next/image";

import { STORE_ROUTES } from "@/constants";
import { SITE_PAGES } from "@/constants/site-pages";
import { onTone } from "@/constants/tones";
import { cn } from "@/lib/cn";
import { contentContainer } from "@/components/storefront/content/page-frame";
import { paperButton } from "@/components/storefront/content/opening";
import { IntentLink } from "@/components/storefront/intent-link";
import { CustomerOnly, VisitorOnly } from "@/components/storefront/shell/session-view";
import { StorefrontShell } from "@/components/storefront/storefront-shell";

import type { Metadata } from "next";

export const metadata: Metadata = { title: "Không tìm thấy trang" };

const plainLink = "m-link rounded-[var(--r-sm)] font-semibold underline underline-offset-4";

/**
 * Any address the storefront does not have, and any page that calls `notFound()` (an order, a quote or a return that is
 * missing or belongs to someone else): in Vietnamese, with the site's menu and the way back, instead of the framework's
 * bare English "404" page. A cup that carries no design, only the number, in the ink of the page itself. The route
 * groups have no not-found file of their own, so this root one renders inside the root layout alone, which has no
 * header or footer: it brings the storefront shell itself.
 */
export default function NotFound() {
  return (
    <StorefrontShell tone="wine">
      <section
        data-fluid=""
        data-head="wine"
        aria-labelledby="khong-tim-thay"
        {...onTone("wine")}
        className="page-screen bg-bg-surface text-ink-primary relative overflow-clip [--stand:14svh]"
      >
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-[var(--stand)] bg-[color-mix(in_srgb,var(--stock-ink)_38%,var(--ground-wine))]"
        />
        <div className={cn(contentContainer, "absolute inset-0")}>
          <div className="flex h-full max-w-[calc(38*var(--u))] flex-col justify-center pb-[var(--stand)]">
            <h1 id="khong-tim-thay" className="heading-page text-page-title lg:whitespace-nowrap">
              Không tìm thấy trang
            </h1>
            <p className="text-lead mt-4 text-pretty">
              Địa chỉ này không đúng, hoặc trang đã được gỡ.
            </p>
            <div className="text-read mt-9 flex flex-wrap items-center gap-x-8 gap-y-4">
              <IntentLink href="/" className={paperButton}>
                Về trang chủ
              </IntentLink>
              {/* A missing order ends here too, so that is what a customer is most likely after. */}
              <CustomerOnly>
                <IntentLink href={STORE_ROUTES.account.orders.list} className={plainLink}>
                  Đơn hàng của tôi
                </IntentLink>
              </CustomerOnly>
              <VisitorOnly>
                <IntentLink href={SITE_PAGES.products.href} className={plainLink}>
                  {SITE_PAGES.products.label}
                </IntentLink>
              </VisitorOnly>
              <IntentLink href={SITE_PAGES.contact.href} className={plainLink}>
                {SITE_PAGES.contact.label}
              </IntentLink>
            </div>
          </div>
          <Image
            src="/landing/cut/c1-cup-404.webp"
            alt="Ly giấy trắng chỉ in số 404"
            width={1200}
            height={1500}
            priority
            sizes="70vh"
            // The foot of the cup is 0.925 down its picture; it stands on the middle of the floor.
            className="absolute right-[6%] bottom-[calc(var(--stand)*0.45-86svh*0.075)] h-[86svh] w-auto max-w-none"
          />
        </div>
      </section>
    </StorefrontShell>
  );
}
