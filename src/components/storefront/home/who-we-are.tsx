import { BRAND } from "@/constants";

import { LANDING_FACTS, LANDING_LINKS, type SellerProfile } from "./data/landing-facts";
import { ParallaxFrame } from "./parallax-frame";
import { SectionLead, SectionLink, SectionTitle } from "./section";
import { AssetSlot } from "./standins";

const note = "text-ink-tertiary mt-2 text-sm leading-[1.375rem]";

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
    <section aria-labelledby="who-title" className="bg-bg-surface text-ink-primary">
      <figure>
        <ParallaxFrame className="relative h-[32.5rem] overflow-hidden">
          <AssetSlot id="A2" alt="Dây chuyền in ly giấy trong xưởng" />
        </ParallaxFrame>
        <figcaption className={`${note} mx-auto w-full max-w-[85rem] px-10`}>
          Hình minh hoạ
        </figcaption>
      </figure>
      <div className="mx-auto grid w-full max-w-[85rem] grid-cols-12 gap-x-6 px-10 pt-16 pb-20">
        <div className="col-span-5">
          <SectionTitle id="who-title">Xưởng in, kho và xe đều do chúng tôi điều phối</SectionTitle>
          <SectionLead className="mt-6">
            {sellerSentence(seller)} Ly và túi in tại xưởng của công ty, về kho trong thùng đã dán
            mã, rồi đi xe nguyên chuyến đến địa chỉ của bạn. Bạn làm việc trong một tài khoản, với
            một nhân viên Sale phụ trách.
          </SectionLead>
          <SectionLead className="mt-4">
            Chat với nhân viên Sale từ {LANDING_FACTS.chatHours}. Mục tiêu của chúng tôi: trả lời
            tin đầu tiên trong {LANDING_FACTS.firstReplyMinutes} phút của giờ làm việc.
          </SectionLead>
          <SectionLink href={LANDING_LINKS.about} className="mt-8">
            Về chúng tôi
          </SectionLink>
        </div>
        <figure className="col-span-3 col-start-7 mt-24">
          <div className="aspect-[3/2] overflow-hidden rounded-[var(--r-md)]">
            <AssetSlot id="A3" alt="Kệ kho với các pallet thùng carton có nhãn" />
          </div>
          <figcaption className={note}>Kho nhận hàng theo từng thùng. Hình minh hoạ</figcaption>
        </figure>
        <figure className="col-span-3 col-start-10">
          <div className="aspect-[3/2] overflow-hidden rounded-[var(--r-md)]">
            <AssetSlot id="A4" alt="Xe tải thùng kín ở cửa kho, pallet thùng carton chờ lên xe" />
          </div>
          <figcaption className={note}>Mỗi đợt giao đi một xe. Hình minh hoạ</figcaption>
        </figure>
      </div>
    </section>
  );
}
