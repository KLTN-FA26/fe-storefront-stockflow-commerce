"use client";

import { useEffect, useRef } from "react";

import { APP_ROUTES, STORE_ROUTES } from "@/constants";
import { SITE_PAGES } from "@/constants/site-pages";
import { useSellerProfile } from "@/features/site-info/queries";
import { contactRows } from "@/features/site-info/selectors";
import { cta } from "@/components/storefront/cta";
import { IntentLink } from "@/components/storefront/intent-link";

const SENT_MESSAGE = "Chúng tôi đã nhận được yêu cầu của Quý khách";

const note = "my-auto max-w-[36rem] pb-[8svh]";

/** In the form's place once it is sent. The button just pressed is gone, so the page's focus comes here. */
export function RequestSent() {
  const heading = useRef<HTMLHeadingElement>(null);
  const { data: seller } = useSellerProfile();
  const phone = contactRows(seller).find(({ href }) => href?.startsWith("tel:"));
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
    heading.current?.focus({ preventScroll: true });
  }, []);
  return (
    <div className={note}>
      <h2 ref={heading} tabIndex={-1} className="heading-page text-chapter focus-visible:outline-0">
        {SENT_MESSAGE}
      </h2>
      <p className="text-read mt-5 text-pretty">
        Nhân viên kinh doanh liên hệ qua số điện thoại hoặc email Quý khách đã cung cấp.
        {phone ? (
          <>
            {" "}
            Cần trao đổi ngay, Quý khách gọi{" "}
            <a
              href={phone.href}
              className="m-link font-semibold whitespace-nowrap underline underline-offset-4"
            >
              {phone.value}
            </a>
            .
          </>
        ) : null}
      </p>
      <p className="text-read mt-3 text-pretty">
        Trong thời gian chờ, Quý khách chuẩn bị tệp in theo hướng dẫn của chúng tôi.
      </p>
      <div className="mt-9 flex flex-wrap gap-4">
        <IntentLink href={SITE_PAGES.designGuide.href} className={cta({ size: "screen" })}>
          {SITE_PAGES.designGuide.label}
        </IntentLink>
        <IntentLink href={APP_ROUTES.home} className={cta({ size: "screen", look: "outline" })}>
          Về trang chủ
        </IntentLink>
      </div>
    </div>
  );
}

/** A signed-in customer has nothing to ask for here: the way on is a design project. */
export function AlreadyCustomer() {
  return (
    <div className={note}>
      <h2 className="heading-page text-chapter">Quý khách đã có tài khoản</h2>
      <p className="text-read mt-5 text-pretty">
        Quý khách tạo dự án thiết kế, sau đó gửi yêu cầu báo giá ngay trong dự án.
      </p>
      <IntentLink href={STORE_ROUTES.design.projects} className={`${cta({ size: "screen" })} mt-9`}>
        Tới dự án thiết kế
      </IntentLink>
    </div>
  );
}
