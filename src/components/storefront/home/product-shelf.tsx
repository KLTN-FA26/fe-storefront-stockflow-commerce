import { LANDING_LINKS } from "./data/landing-facts";
import { LandingSection, SectionLead, SectionLink, SectionTitle } from "./section";
import { ShelfItem } from "./standins";

import type { LandingAssetId } from "./data/landing-assets";

const PAPER_CUP = "In lụa một mặt. In offset hoặc flexo quấn tròn.";
const PLASTIC_CUP = "In lụa một mặt, hai mặt hoặc quấn tròn. In offset khô hai mặt hoặc quấn tròn.";
const BAG = "In lụa một hoặc hai mặt. In offset hoặc flexo một mặt, hai mặt hoặc quấn tròn.";

/** The six product types the print configuration knows (BE `V20270410000200:34-39`) and how each is printed (`:65-81`). */
const SHELF: readonly { id: LandingAssetId; name: string; prints: string }[] = [
  { id: "A1-1", name: "Ly giấy trắng", prints: PAPER_CUP },
  { id: "A1-2", name: "Ly giấy kraft", prints: PAPER_CUP },
  { id: "A1-3", name: "Ly nhựa PET", prints: PLASTIC_CUP },
  { id: "A1-4", name: "Ly nhựa PP", prints: PLASTIC_CUP },
  { id: "A1-5", name: "Túi kraft nâu", prints: BAG },
  { id: "A1-6", name: "Túi kraft trắng", prints: BAG },
];

/** Section 4: six things on one shelf, one ground line, sizes to scale; a name and how it prints under each, no cards. */
export function ProductShelf() {
  return (
    <LandingSection labelledBy="shelf-title">
      <div className="grid grid-cols-12 gap-x-6">
        <div className="col-span-7">
          <SectionTitle id="shelf-title">Sáu loại ly và túi đang nhận in</SectionTitle>
        </div>
        <SectionLead className="col-span-4 col-start-9 self-end">
          Giá và quy cách thùng của từng mẫu nằm trong danh mục, xem được sau khi đăng nhập.
        </SectionLead>
      </div>
      <ul className="bg-bg-muted border-border-strong mt-16 grid h-[24rem] grid-cols-6 items-end gap-x-6 border-b-2 px-6">
        {SHELF.map((item) => (
          <li key={item.id} className="group flex justify-center">
            <div className="brightness-95 transition-[filter,transform] duration-200 ease-out group-hover:-translate-y-1 group-hover:brightness-100 motion-reduce:transform-none">
              <ShelfItem id={item.id} alt={`${item.name}, chưa in`} />
            </div>
          </li>
        ))}
      </ul>
      <dl className="mt-5 grid grid-cols-6 gap-x-6 px-6">
        {SHELF.map((item) => (
          <div key={item.id}>
            <dt className="font-display text-xl leading-7 font-semibold">{item.name}</dt>
            <dd className="text-ink-secondary mt-2 text-[0.9375rem] leading-6">{item.prints}</dd>
          </div>
        ))}
      </dl>
      <SectionLink href={LANDING_LINKS.products} className="mt-12">
        Xem sản phẩm nhận in
      </SectionLink>
    </LandingSection>
  );
}
