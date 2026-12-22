"use client";

import Link from "next/link";

import { APP_ROUTES, STORE_ROUTES } from "@/constants";
import { useSignedIn } from "@/lib/auth/use-signed-in";
import { cn } from "@/lib/cn";

import { NamedCup } from "./journey/named-cup";
import { focusRing } from "./section";
import { useShopName } from "./shop-name";
import css from "./story.module.css";
import { serif } from "./type";

const button =
  "inline-flex h-12 items-center justify-center px-6 text-base font-semibold transition-colors";

/** What the closing section says and offers, by whether the visitor is a signed-in customer. */
export function closingFor(signedIn: boolean | undefined) {
  return signedIn
    ? {
        title: "Tiếp tục với dự án thiết kế của bạn",
        body: "Đặt logo lên mẫu, gửi duyệt, rồi xin báo giá ngay trong dự án.",
        primary: { label: "Vào dự án thiết kế", href: STORE_ROUTES.design.projects },
        secondary: null,
      }
    : {
        title: "Bắt đầu bằng tên doanh nghiệp và mã số thuế",
        body: "Gửi yêu cầu mở tài khoản doanh nghiệp. Nhân viên Sale liên hệ lại và tạo tài khoản, rồi bạn đặt logo lên mẫu và xin báo giá ngay trong đó.",
        primary: { label: "Mở tài khoản doanh nghiệp", href: APP_ROUTES.openAccount },
        secondary: { label: "Đăng nhập", href: APP_ROUTES.login },
      };
}

/** About how wide a name is in the headline's italic, in ems of its size: a capital takes more than a small letter. */
export const emsOf = (name: string) =>
  Array.from(name).reduce(
    (sum, letter) => sum + (/[\p{Lu}\d&@]|[mwMW]/u.test(letter) ? 0.62 : 0.44),
    0,
  );

/** The last section: the opening headline again, now beside the visitor's own cup, and the one action. */
export function Closing() {
  const content = closingFor(useSignedIn());
  const { printedName } = useShopName();
  return (
    <section data-stop aria-labelledby="closing-title" className={css.story}>
      <div className="relative mx-auto min-h-[inherit] w-full max-w-[var(--page-w)]">
        <div className={css.cup}>
          <NamedCup width={1200} />
        </div>
        <div className={css.words}>
          <h2 id="closing-title" className={cn(serif.className, css.close)}>
            Ly in tên{" "}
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
