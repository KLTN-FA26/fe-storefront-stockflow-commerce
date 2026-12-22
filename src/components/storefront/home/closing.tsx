"use client";

import Image from "next/image";
import Link from "next/link";

import { APP_ROUTES, STORE_ROUTES } from "@/constants";
import { useSignedIn } from "@/lib/auth/use-signed-in";
import { cn } from "@/lib/cn";

import { LANDING_ASSETS } from "./data/landing-assets";
import { LANDING_FACTS } from "./data/landing-facts";
import { useShopName } from "./shop-name";
import css from "./story.module.css";

const button =
  "inline-flex h-12 items-center justify-center rounded-[var(--r-md)] px-6 text-base font-semibold transition-colors";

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

/**
 * Section 10 closes the loop with the opening shot: the counter the page began on, as wide as the screen, and the
 * cup where it stood, with the name the visitor typed - the picture the journey composed - and the one action.
 */
export function Closing() {
  const signedIn = useSignedIn();
  const { cupShot } = useShopName();
  const content = closingFor(signedIn);
  const plate = LANDING_ASSETS.P0;
  const cup = LANDING_ASSETS.C1;
  return (
    <section aria-labelledby="closing-title" data-landing className={cn(css.story, css.bookend)}>
      {/* The opening shot again: the same counter, the cup where it stood, now carrying the visitor's name. */}
      <div data-enter="window" aria-hidden={!(cupShot || cup.ready)} className={css.bookendPicture}>
        <div data-camera>
          {plate.ready ? (
            <Image src={plate.src} alt="" width={plate.width} height={plate.height} sizes="100vw" />
          ) : null}
        </div>
        {cupShot || cup.ready ? (
          <div data-subject className={css.bookendCup}>
            <span className={css.bookendShadow} />
            <Image
              src={cupShot ?? cup.src}
              alt="Chiếc ly mang tên quán bạn đã gõ"
              width={cup.width}
              height={cup.height}
              sizes="30vw"
              unoptimized={cupShot !== null}
            />
          </div>
        ) : null}
      </div>
      <div className={css.bookendShade} />
      <div className="relative mx-auto grid w-full max-w-[min(90rem,var(--page-w,85rem))] grid-cols-12 items-center gap-x-6 px-10 py-24">
        <div className="col-span-6">
          <h2
            id="closing-title"
            data-enter="title"
            className="font-display text-[2.75rem] leading-[3.375rem] font-bold tracking-normal text-balance"
          >
            {content.title}
          </h2>
          <p
            className={cn(
              css.soft,
              "mt-6 max-w-[34rem] text-[1.0625rem] leading-[1.875rem] tracking-[0.005em] text-pretty",
            )}
          >
            {content.body}
          </p>
          <div data-enter="rise" className="mt-8 flex flex-wrap gap-3">
            <Link href={content.primary.href} className={cn(button, css.primary, css.focus)}>
              {content.primary.label}
            </Link>
            {content.secondary ? (
              <Link href={content.secondary.href} className={cn(button, css.secondary, css.focus)}>
                {content.secondary.label}
              </Link>
            ) : null}
          </div>
          <p className={cn(css.soft, "mt-6 text-sm leading-[1.375rem]")}>
            Chat với nhân viên Sale từ {LANDING_FACTS.chatHours}.
          </p>
        </div>
      </div>
    </section>
  );
}
