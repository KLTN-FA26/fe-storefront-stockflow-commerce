import Image from "next/image";
import Link from "next/link";

import { APP_ROUTES, CHAT_WITH_SALES, OPEN_ACCOUNT_LABEL, STORE_ROUTES } from "@/constants";
import { cn } from "@/lib/cn";

import { SellerContacts, SellerDetails } from "@/features/site-info";
import { contentContainer } from "@/components/storefront/content";
import { FACTS } from "@/content/facts";
import { pageMetadata } from "@/content/metadata";

import type { ReactNode } from "react";

const CONTACT = {
  title: "Liên hệ",
  description:
    "Chat với Sale phụ trách nếu bạn đã có tài khoản; gửi yêu cầu mở tài khoản doanh nghiệp nếu chưa có. Giờ làm việc thứ Hai đến thứ Bảy, 08:00–17:30.",
};

export const metadata = pageMetadata("/lien-he", CONTACT);

const button = cn(
  "inline-flex h-12 shrink-0 items-center rounded-[var(--r-sm)] border px-6 text-[0.9375rem] font-semibold transition-colors",
  "focus-visible:ring-accent focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none",
);

/** One way to get in touch: who it is for, what happens, and the way in. */
function Way({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="border-border-default border-t py-8">
      <h2
        id={id}
        className="heading-serif text-section text-ink-primary scroll-mt-[calc(var(--header-h)+2rem)]"
      >
        {title}
      </h2>
      <div className="mt-3 max-w-[38rem]">{children}</div>
    </section>
  );
}

/**
 * The contact page: the ways to get in touch are the page. The office beside them stays in sight. No new form: the only
 * one is the account request. Phone, e-mail, hotline and Zalo come from the back end.
 */
export default function ContactPage() {
  return (
    <div className="relative">
      <div className={cn(contentContainer, "grid grid-cols-12 gap-x-6")}>
        <div className="col-span-7 pt-10 pr-12 pb-16">
          <h1 className="heading-serif text-page-title text-ink-primary mb-7">{CONTACT.title}</h1>
          <Way id="chua-co-tai-khoan" title="Bạn chưa có tài khoản">
            <p className="text-read text-ink-primary">
              Gửi yêu cầu mở tài khoản, Sale liên hệ lại và mở tài khoản cho bạn. Báo giá chỉ lập
              cho doanh nghiệp đã có tài khoản.
            </p>
            <Link
              href={APP_ROUTES.openAccount}
              className={cn(
                button,
                "bg-ink-primary border-ink-primary text-bg-surface hover:bg-ink-primary/85 mt-5",
              )}
            >
              {OPEN_ACCOUNT_LABEL}
            </Link>
          </Way>
          <Way id="co-tai-khoan" title="Bạn đã có tài khoản">
            <p className="text-read text-ink-primary">
              Chat với Sale phụ trách doanh nghiệp bạn, {FACTS.chatDays},{" "}
              <span className="whitespace-nowrap">{FACTS.chatHours}</span> giờ Việt Nam. Mục tiêu
              của chúng tôi: trả lời tin đầu trong {FACTS.chatFirstReplyMinutes} phút làm việc và
              giải quyết trong {FACTS.chatResolveWorkingDays} ngày làm việc.
            </p>
            <Link
              href={STORE_ROUTES.chat.list}
              className={cn(
                button,
                "border-border-strong text-ink-primary hover:border-ink-primary mt-5",
              )}
            >
              {CHAT_WITH_SALES}
            </Link>
          </Way>
          <Way id="kenh-khac" title="Điện thoại và email">
            <SellerContacts />
          </Way>
          <Way id="phap-nhan" title="Thông tin doanh nghiệp">
            <SellerDetails />
          </Way>
        </div>
      </div>
      <div className="absolute inset-y-0 right-0 left-[calc(50%+var(--page-w)/12)] max-2xl:left-[58.5%]">
        <div className="sticky top-[var(--header-h)] h-[calc(100vh-var(--header-h))]">
          <div className="relative size-full">
            <Image
              src="/landing/real/s1-office-window.webp"
              alt="Ly giấy trên bàn văn phòng, sau cửa kính là xưởng in"
              fill
              priority
              sizes="42vw"
              className="object-cover object-[30%_50%]"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
