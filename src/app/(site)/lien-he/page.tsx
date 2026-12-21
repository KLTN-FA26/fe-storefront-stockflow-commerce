import Link from "next/link";

import { APP_ROUTES, CHAT_WITH_SALES, OPEN_ACCOUNT_LABEL, STORE_ROUTES } from "@/constants";
import { cn } from "@/lib/cn";

import { SellerContactRows, SellerLegalCard } from "@/features/site-info";
import { ContentLink, contentContainer, PageHeading } from "@/components/storefront/content";
import { FACTS } from "@/content/facts";
import { pageMetadata } from "@/content/metadata";

const CONTACT = {
  title: "Liên hệ",
  description:
    "Chat với nhân viên Sale phụ trách nếu bạn đã có tài khoản; gửi yêu cầu mở tài khoản doanh nghiệp nếu chưa có. Giờ làm việc thứ Hai đến thứ Bảy, 08:00–17:30.",
};

export const metadata = pageMetadata("/lien-he", CONTACT);

const heading = "font-public text-section text-ink-primary font-semibold";
const primaryLink = cn(
  "bg-accent text-ink-inverse inline-flex h-11 items-center rounded-[var(--r-md)] px-5 text-sm font-semibold transition-opacity hover:opacity-90",
  "focus-visible:ring-accent focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none",
);

/**
 * The contact page (SO-DO-TRANG.md §3.12): the channels on the left, by kind of visitor; the company on the right. No
 * new form: the only one is the account request. Phone, e-mail, hotline and Zalo show only when the back end has them.
 */
export default function ContactPage() {
  return (
    <>
      <PageHeading
        title={CONTACT.title}
        summary={[
          "Đã có tài khoản: chat với nhân viên Sale phụ trách doanh nghiệp bạn. Chưa có: gửi yêu cầu mở tài khoản doanh nghiệp, Sale sẽ liên hệ lại.",
        ]}
      />
      <div className={cn(contentContainer, "grid grid-cols-12 gap-6 py-16")}>
        <div className="col-span-12 space-y-12 lg:col-span-6 lg:col-start-4">
          <section aria-labelledby="co-tai-khoan" className="space-y-4">
            <h2 id="co-tai-khoan" className={heading}>
              Bạn đã có tài khoản
            </h2>
            <p className="text-read text-ink-primary">
              {CHAT_WITH_SALES} trong tài khoản, {FACTS.chatDays}, {FACTS.chatHours} giờ Việt Nam.
              Mục tiêu của chúng tôi: trả lời tin đầu trong {FACTS.chatFirstReplyMinutes} phút làm
              việc và giải quyết trong {FACTS.chatResolveWorkingDays} ngày làm việc.
            </p>
            <p className="text-read">
              <ContentLink href={STORE_ROUTES.chat.list}>Mở khung chat</ContentLink>
              <span className="text-ink-tertiary"> (cần đăng nhập)</span>
            </p>
          </section>
          <section aria-labelledby="chua-co-tai-khoan" className="space-y-4">
            <h2 id="chua-co-tai-khoan" className={heading}>
              Bạn chưa có tài khoản
            </h2>
            <p className="text-read text-ink-primary">
              Báo giá chỉ lập cho doanh nghiệp đã có tài khoản. Gửi yêu cầu mở tài khoản, nhân viên
              Sale liên hệ lại và mở tài khoản cho bạn.
            </p>
            <Link href={APP_ROUTES.openAccount} className={primaryLink}>
              {OPEN_ACCOUNT_LABEL}
            </Link>
          </section>
          <SellerContactRows
            title="Điện thoại và email"
            headingClassName={heading}
            className="text-read text-ink-primary space-y-2"
          />
        </div>
        <aside className="col-span-12 lg:col-span-3" aria-label="Thông tin doanh nghiệp">
          <SellerLegalCard className="text-note text-ink-secondary border-border-default rounded-[var(--r-md)] border p-5" />
        </aside>
      </div>
    </>
  );
}
