"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { APP_ROUTES, STORE_ROUTES } from "@/constants";
import { useSignedIn } from "@/lib/auth/use-signed-in";
import { cn } from "@/lib/cn";

import { LANDING_ASSETS } from "./data/landing-assets";
import { drawCupComposite } from "./journey/cup-composite";
import { useShopName } from "./shop-name";
import css from "./story.module.css";
import { serif } from "./type";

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

/** The cup of the opening once more, small, with the name typed there. Drawn once it comes near. */
function ClosingCup() {
  const { ink, printedName } = useShopName();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [photo, setPhoto] = useState<HTMLImageElement | null>(null);
  useEffect(() => {
    const host = canvas.current;
    if (!host) return;
    const watcher = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        watcher.disconnect();
        const image = new Image();
        image.onload = () => setPhoto(image);
        image.src = LANDING_ASSETS.C1.src;
      },
      { rootMargin: "800px 0px" },
    );
    watcher.observe(host);
    return () => watcher.disconnect();
  }, []);
  useEffect(() => {
    if (canvas.current && photo && ink)
      drawCupComposite(canvas.current, { photo, ink, text: printedName });
  }, [photo, ink, printedName]);
  return (
    <div className={css.cup}>
      <canvas
        ref={canvas}
        width={800}
        height={1000}
        role="img"
        aria-label={`Ly giấy in tên ${printedName}`}
      />
    </div>
  );
}

/** The last section: the opening headline again beside its cup, with the name typed there, and the one action. */
export function Closing() {
  const content = closingFor(useSignedIn());
  const { printedName } = useShopName();
  return (
    <section aria-labelledby="closing-title" className={css.story}>
      <div className="mx-auto grid w-full max-w-[var(--page-w,85rem)] grid-cols-12 items-center gap-x-6 px-10 py-16">
        <div className="col-span-8">
          <h2 id="closing-title" className={cn(serif.className, css.close)}>
            Ly in tên <em>{printedName}</em>
          </h2>
          <p className="mt-7 text-xl leading-8 font-semibold">{content.title}</p>
          <p className={cn(css.soft, "mt-2 max-w-[36rem] text-[1.0625rem] leading-7 text-pretty")}>
            {content.body}
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href={content.primary.href} className={cn(button, css.primary, css.focus)}>
              {content.primary.label}
            </Link>
            {content.secondary ? (
              <Link href={content.secondary.href} className={cn(button, css.secondary, css.focus)}>
                {content.secondary.label}
              </Link>
            ) : null}
          </div>
        </div>
        <div className="col-span-4">
          <ClosingCup />
        </div>
      </div>
    </section>
  );
}
