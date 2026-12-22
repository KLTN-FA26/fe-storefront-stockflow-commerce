"use client";

import Link from "next/link";

import { APP_ROUTES, STORE_ROUTES } from "@/constants";
import { useSignedIn } from "@/lib/auth/use-signed-in";
import { cn } from "@/lib/cn";

import { NamedCup } from "./journey/named-cup";
import { focusRing } from "./section";
import { useShopName } from "./shop-name";
import css from "./story.module.css";

const button =
  "inline-flex h-12 items-center justify-center px-6 text-base font-semibold transition-colors";

/** What the closing section says and offers, by whether the visitor is a signed-in customer. */
export function closingFor(signedIn: boolean | undefined) {
  return signedIn
    ? {
        title: "Tiếp tục dự án thiết kế của Quý khách",
        body: "Quý khách hoàn thiện thiết kế, gửi duyệt và yêu cầu báo giá trong dự án.",
        primary: { label: "Mở dự án thiết kế", href: STORE_ROUTES.design.projects },
        secondary: null,
      }
    : {
        title: "Bắt đầu đặt hàng cho doanh nghiệp của Quý khách",
        body: "Quý khách gửi thông tin doanh nghiệp; nhân viên kinh doanh liên hệ và mở tài khoản. Sau đó, Quý khách thiết kế trên mẫu sản phẩm và yêu cầu báo giá trong tài khoản.",
        primary: { label: "Mở tài khoản doanh nghiệp", href: APP_ROUTES.openAccount },
        secondary: { label: "Đăng nhập", href: APP_ROUTES.login },
      };
}

/** About how wide a name is in the headline, in ems of its size: a capital takes more than a small letter. */
export const emsOf = (name: string) =>
  Array.from(name).reduce(
    (sum, letter) => sum + (/[\p{Lu}\d&@]|[mwMW]/u.test(letter) ? 0.7 : 0.58),
    0,
  );

/** The last section: the opening headline again, now beside the visitor's own cup, and the one action. */
export function Closing() {
  const content = closingFor(useSignedIn());
  const { printedName } = useShopName();
  return (
    <section aria-labelledby="closing-title" className={css.story}>
      <div className="relative mx-auto min-h-[inherit] w-full max-w-[var(--page-w)]">
        <div className={css.cup}>
          <NamedCup width={1200} />
        </div>
        <div className={css.words}>
          <h2 id="closing-title" className={css.close}>
            Ly in thương hiệu{" "}
            <em style={{ ["--ems" as string]: Math.max(4, emsOf(printedName)) }}>{printedName}</em>
          </h2>
          <p className="mt-[clamp(0.75rem,2.6svh,2rem)] text-xl leading-8 font-semibold">
            {content.title}
          </p>
          <p
            className={cn(css.soft, "mt-1.5 max-w-[36rem] text-[1.0625rem] leading-7 text-pretty")}
          >
            {content.body}
          </p>
          <div className="mt-[clamp(1.25rem,3.4svh,2.25rem)] flex flex-wrap gap-3">
            <Link href={content.primary.href} className={cn(button, css.primary, focusRing)}>
              {content.primary.label}
            </Link>
            {content.secondary ? (
              <Link href={content.secondary.href} className={cn(button, css.secondary, focusRing)}>
                {content.secondary.label}
              </Link>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
