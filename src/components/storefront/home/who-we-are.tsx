import { BRAND } from "@/constants";

import { LANDING_FACTS, LANDING_LINKS, type SellerProfile } from "./data/landing-facts";
import { SectionLead, SectionLink, SectionPlate, SectionTitle } from "./section";

/** The first sentence: the legal entity as the system prints it on contracts, or the brand alone while none is known. */
export function sellerSentence(seller: SellerProfile | null | undefined): string {
  const legalName = seller?.legalName.trim();
  if (!legalName) return `Chúng tôi là ${BRAND.name}.`;
  const taxCode = seller?.taxCode?.trim();
  const address = seller?.address?.trim();
  return `Chúng tôi là ${legalName}${taxCode ? `, mã số thuế ${taxCode}` : ""}${address ? `, trụ sở tại ${address}` : ""}.`;
}

/**
 * Section 3, "who does this": the legal entity and where the goods are made, no track record. `seller` is the slot
 * the seller-profile module fills; absent, the sentence names the brand and shows no tax code or address.
 */
export function WhoWeAre({ seller }: { seller?: SellerProfile | null }) {
  return (
    <section aria-labelledby="who-title" data-landing className="bg-bg-surface text-ink-primary">
      {/*
        The journey's last picture, seen as it ends: the plant and its warehouse from the air, one door open, the
        truck at it (shot S8 of QUY-TRINH-THAT.md). The moving cup line that stood here was withdrawn: cups do not
        leave a forming machine standing apart on a flat belt.
      */}
      <SectionPlate src="/landing/real/s8a-aerial-roof.webp" position="50% 58%" tall>
        <p data-enter="rise" className="mb-4 text-sm tracking-[0.08em] text-white/70 uppercase">
          Ai làm năm bước ấy
        </p>
        <div className="max-w-[44rem]">
          <SectionTitle id="who-title">Xưởng in, kho và xe đều do chúng tôi điều phối</SectionTitle>
        </div>
        <SectionLead className="mt-5 max-w-[34rem] text-white/80">
          {sellerSentence(seller)} Ly và túi in tại xưởng của công ty, về kho trong thùng đã dán mã,
          rồi đi xe nguyên chuyến đến địa chỉ của bạn.
        </SectionLead>
      </SectionPlate>
      {/* The warehouse and the dock were the journey's own screens; they are not shown again as thumbnails. */}
      <div className="mx-auto grid w-full max-w-[85rem] grid-cols-12 items-end gap-x-6 px-10 pt-10 pb-14">
        <div className="col-span-7">
          <SectionLead>
            Bạn làm việc trong một tài khoản, với một nhân viên Sale phụ trách. Chat với nhân viên
            Sale từ {LANDING_FACTS.chatHours}. Mục tiêu của chúng tôi: trả lời tin đầu tiên trong{" "}
            {LANDING_FACTS.firstReplyMinutes} phút của giờ làm việc.
          </SectionLead>
        </div>
        <div className="col-span-4 col-start-9 flex justify-end">
          <SectionLink href={LANDING_LINKS.about}>Về chúng tôi</SectionLink>
        </div>
      </div>
    </section>
  );
}
