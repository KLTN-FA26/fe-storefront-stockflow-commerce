import { onTone } from "@/constants/tones";
import { cn } from "@/lib/cn";
import { inkHalf, onInk } from "@/components/storefront/auth/split";
import { TriedCup } from "@/components/storefront/auth/tried-cup";
import { openingTitle } from "@/components/storefront/content/opening";

/** What happens after the form, so a visitor knows no account is opened on the spot (KE-HOACH §10.3). */
const NEXT_STEPS = [
  "Nhân viên kinh doanh liên hệ, xác minh mã số thuế.",
  "Quý khách nhận email kích hoạt tài khoản.",
  "Quý khách gửi thiết kế và nhận báo giá.",
] as const;

/** Not for a customer who comes here: they have nothing to send. */
const VISITOR = "[[data-session=customer]_&]:hidden";

/**
 * The page's left half: why an account, what follows the request, and the visitor's cup on the edge of the window. The
 * cup takes the room the title and the words leave it, whatever the window: it never stands behind either. Once `sent`
 * it asks for nothing any more.
 */
export function AccountInk({ company, sent }: { company: string; sent: boolean }) {
  return (
    <header
      {...onTone("tried")}
      className={cn(inkHalf, "bg-bg-surface text-ink-primary overflow-clip")}
    >
      <div
        className={cn(
          onInk,
          "flex flex-col pt-[5svh] pb-10 lg:pb-0",
          "lg:sticky lg:top-(--header-h) lg:h-[calc(100dvh-var(--header-h))] lg:min-h-[35rem]",
        )}
      >
        <h1 className={openingTitle}>
          Mở tài khoản <span className="lg:block">doanh nghiệp</span>
        </h1>
        <div className="relative mt-[2.5svh] grow lg:[container-type:size]">
          <div className="lg:max-w-[calc(18*var(--u))]">
            <p className="text-lead text-pretty">
              Báo giá được lập trong tài khoản.
              {sent ? null : (
                <span className={VISITOR}>
                  {" "}
                  Quý khách gửi thông tin doanh nghiệp để chúng tôi mở tài khoản.
                </span>
              )}
            </p>
            <div className={VISITOR}>
              <h2 className="heading-page-small mt-[4svh]">
                {sent ? "Tiếp theo" : "Sau khi gửi yêu cầu"}
              </h2>
              <ol className="text-support mt-3 space-y-2.5">
                {NEXT_STEPS.map((text, index) => (
                  <li key={text} className="flex gap-3.5">
                    <span aria-hidden="true" className="font-semibold tabular-nums">
                      {index + 1}
                    </span>
                    <span className="text-pretty">{text}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
          {/*
           * On its picture the cup is 0.827 of the height, rim to foot, and 0.634 of it wide; 0.073 lie under the foot
           * and 0.084 right of the rim.
           */}
          <TriedCup
            name={company}
            round={sent}
            className={cn(
              "absolute hidden h-(--picture) lg:block",
              "[--picture:min(calc((100cqh-1.5svh)/0.827),calc((100cqw-22*var(--u))/0.634))]",
              "right-[calc(2*var(--u)-0.084*var(--picture))] bottom-[calc(1.5svh-0.073*var(--picture))]",
            )}
          />
        </div>
      </div>
    </header>
  );
}
