import Image from "next/image";
import Link from "next/link";

import { cn } from "@/lib/cn";

import { LANDING_ASSETS, type LandingAssetId } from "./data/landing-assets";
import { LANDING_FACTS, LANDING_LINKS } from "./data/landing-facts";
import { FlatBand, QuoteLink, ShopNameField } from "./hero-controls";
import css from "./story.module.css";

const button =
  "inline-flex h-12 items-center justify-center rounded-[var(--r-md)] px-6 text-base font-semibold transition-colors";

function Still({
  id,
  alt,
  priority = false,
}: {
  id: LandingAssetId;
  alt: string;
  priority?: boolean;
}) {
  const asset = LANDING_ASSETS[id];
  return (
    <Image
      data-still
      src={asset.src}
      alt={alt}
      width={asset.width}
      height={asset.height}
      sizes="90vw"
      priority={priority}
      className={css.still}
    />
  );
}

interface BeatCopy {
  still: LandingAssetId;
  stillAlt: string;
  name: string;
  title: string;
  body: string;
  holds: string;
}

const F = LANDING_FACTS;

/** The five beats. Each body is two or three short sentences; every figure comes from `LANDING_FACTS`. */
const BEAT_COPY: readonly BeatCopy[] = [
  {
    still: "A5-1",
    stillAlt: "Dải in trải phẳng nằm cạnh chiếc ly rồi quấn lên thân ly",
    name: "Tệp thiết kế",
    title: "Bạn đặt logo lên mẫu, hệ thống kiểm tệp ngay",
    body: `Gửi ảnh PNG, JPEG hoặc WebP từ ${F.imageMinDpi} DPI, kèm tệp gốc AI, PDF, EPS, SVG hoặc CDR nếu có. Hệ thống kiểm định dạng, vùng in và quét mã độc. Nhân viên Sale xem, rồi Điều phối sản xuất duyệt kỹ thuật.`,
    holds: "Bản thiết kế đã duyệt, có số màu và cách in.",
  },
  {
    still: "A5-2",
    stillAlt: "Tờ báo giá và tờ hợp đồng đã ký nằm sau chiếc ly",
    name: "Báo giá và hợp đồng",
    title: "Báo giá theo số thùng, hợp đồng ký bằng mã OTP",
    body: `Báo giá tính theo thùng, có hiệu lực ${F.quoteValidDays} ngày. Hợp đồng ghi các đợt giao và các đợt thanh toán, bạn có ${F.contractSigningDays} ngày để ký. Ký bằng mã gửi về email, mã dùng trong ${F.otpMinutes} phút.`,
    holds: "Báo giá, hợp đồng đã ký có mã QR để xác minh.",
  },
  {
    still: "A5-3",
    stillAlt: "Cận cảnh vùng in trên ly dưới một vệt sáng",
    name: "Mẫu in",
    title: "In mẫu trước, bạn duyệt rồi mới in hàng loạt",
    body: `Mỗi hợp đồng có ${F.freeSampleRounds} vòng mẫu in miễn phí, bạn duyệt ảnh mẫu trong tài khoản. Trước khi in hàng loạt, bạn huỷ đơn không mất phí và được hoàn đủ tiền đã trả.`,
    holds: "Mẫu in đã duyệt.",
  },
  {
    still: "A5-4",
    stillAlt: "Thùng carton đã dán nhãn mang mã thùng và tên quán",
    name: "In, đóng thùng, nhập kho",
    title: "Hàng về kho trong thùng, mỗi thùng một mã",
    body: `Xưởng in đủ số lượng rồi đóng thùng. Kho nhận từng thùng theo mã và giữ đúng số thùng của hợp đồng cho đơn của bạn. Số lượng giao được lệch tối đa ${F.quantityTolerancePercent}%.`,
    holds: "Trạng thái đơn và từng đợt giao trong tài khoản.",
  },
  {
    still: "A5-5",
    stillAlt: "Pallet thùng carton đi vào thùng xe tải",
    name: "Xe nguyên chuyến",
    title: "Mỗi đợt giao là một chuyến xe riêng",
    body: "Hàng đi xe nguyên chuyến đến địa chỉ trong hợp đồng. Trả xong đợt thanh toán trước giao thì xe nhận hàng. Bạn thấy biển số và mã vận đơn trong tài khoản; sau mỗi lần giao có hoá đơn VAT điện tử.",
    holds: "Phiếu giao hàng, hoá đơn điện tử.",
  },
];

/**
 * The words and stills of the opening screen and the five beats, rendered on the server: `StoryStage` lays them out
 * and moves them, but they are complete without it.
 */
export function StoryCopy() {
  return (
    <>
      <div data-block="hero" className={css.block}>
        <div data-copy className={css.copy}>
          <h1 className="font-display text-[4.5rem] leading-[4.75rem] font-bold tracking-[-0.02em] text-balance">
            Ly và túi kraft in theo thiết kế của bạn
          </h1>
          <p
            className={cn(
              css.soft,
              "mt-6 max-w-[34rem] text-[1.0625rem] leading-[1.875rem] tracking-[0.005em]",
            )}
          >
            Ly giấy, ly nhựa PET, PP và túi kraft, in tại xưởng của công ty, bán theo thùng cho
            doanh nghiệp. Ký hợp đồng, trả tiền theo đợt bằng chuyển khoản, giao nguyên xe.
          </p>
          <div className="mt-8 max-w-[34rem]">
            <ShopNameField />
          </div>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <QuoteLink className={cn(button, css.primary, css.focus)}>Yêu cầu báo giá</QuoteLink>
            <Link href={LANDING_LINKS.process} className={cn(button, css.secondary, css.focus)}>
              Xem quy trình đặt in
            </Link>
          </div>
          <p className={cn(css.soft, "mt-4 text-sm leading-[1.375rem]")}>
            Mỗi hợp đồng có {F.freeSampleRounds} vòng mẫu in miễn phí.
          </p>
          <FlatBand />
        </div>
        <Still id="A5-0" alt="Chiếc ly giấy 12oz mang bản in thử" priority />
        <p data-hero-note className={cn(css.caption, css.soft, "text-sm leading-[1.375rem]")}>
          Hình xem trước để tham khảo, màu in thật có thể khác trên màn hình.
        </p>
      </div>

      {BEAT_COPY.map((beat, index) => (
        <article
          key={beat.name}
          data-block={`c${index + 1}`}
          className={css.block}
          aria-labelledby={`beat-${index + 1}`}
        >
          <div data-copy className={css.copy}>
            {index === 0 ? (
              <h2 className="font-display mb-10 text-[2.75rem] leading-[3.125rem] font-bold tracking-[-0.015em] text-balance">
                Từ tệp thiết kế đến chuyến xe
              </h2>
            ) : null}
            <p className={cn(css.soft, "text-sm leading-[1.375rem] font-medium")}>
              Chặng {index + 1}/5 · {beat.name}
            </p>
            <h3
              id={`beat-${index + 1}`}
              className="font-display mt-3 text-[1.625rem] leading-8 font-semibold text-balance"
            >
              {beat.title}
            </h3>
            <p
              className={cn(
                css.soft,
                "mt-4 max-w-[30rem] text-[1.0625rem] leading-[1.875rem] tracking-[0.005em]",
              )}
            >
              {beat.body}
            </p>
            <p
              className={cn(
                css.rule,
                "mt-6 max-w-[30rem] border-t pt-4 text-[1.0625rem] leading-7",
              )}
            >
              <span className={css.soft}>Bạn cầm: </span>
              {beat.holds}
            </p>
            {index === 4 ? (
              <p className="mt-6">
                <Link
                  href={LANDING_LINKS.process}
                  className={cn(
                    css.link,
                    css.focus,
                    "text-[1.0625rem] font-semibold underline-offset-4 hover:underline",
                  )}
                >
                  Xem đủ quy trình và thời hạn
                </Link>
              </p>
            ) : null}
          </div>
          <Still id={beat.still} alt={beat.stillAlt} />
          {index === 2 ? (
            <p
              data-show-at="2.62"
              data-hide-at="2.98"
              className={cn(
                css.overlay,
                css.card,
                "top-[22%] right-[4%] rounded-[var(--r-md)] px-4 py-2 text-sm font-medium",
              )}
            >
              Mẫu vòng 1: đã duyệt
            </p>
          ) : null}
          {index === 4 ? (
            <div
              data-show-at="4.6"
              className={cn(
                css.overlay,
                css.card,
                "right-[6%] bottom-[14%] rounded-[var(--r-md)] px-5 py-4",
              )}
            >
              <p className="font-mono text-[0.8125rem] leading-5 font-medium">
                Biển số 00X-000.00 · Mã vận đơn SFC-HAN-261204-007-7
              </p>
              <p className={cn(css.soft, "mt-1 text-xs")}>Số minh hoạ</p>
            </div>
          ) : null}
        </article>
      ))}
    </>
  );
}
