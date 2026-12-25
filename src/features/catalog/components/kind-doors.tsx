import Link from "next/link";

import { DeskSection } from "@/components/storefront/desk/desk-page";
import { GoodsPicture } from "@/components/storefront/desk/goods-picture";
import { STORE_ROUTES } from "@/constants";

import { KIND_NAMES, type KindId } from "../kinds";

import type { ReactNode } from "react";

const DOORS: readonly KindId[] = ["ly-giay", "ly-nhua", "tui-giay"];
const TITLE_ID = "kind-doors-title";

/** The way on for a search with no text yet or next to nothing found, and for a product that is gone: the goods by their kinds. */
export function KindDoors({ aside }: { aside?: ReactNode }) {
  return (
    <DeskSection id={TITLE_ID} title="Xem theo loại" aside={aside}>
      <nav aria-labelledby={TITLE_ID} className="mt-5 grid grid-cols-3 gap-x-4 gap-y-8 lg:gap-x-6">
        {DOORS.map((id) => (
          <Link
            key={id}
            href={`${STORE_ROUTES.catalog.list}?kind=${id}`}
            className="block rounded-[var(--r-md)]"
          >
            <GoodsPicture
              said={[KIND_NAMES[id]]}
              sizes="34vw"
              className="h-44 rounded-[var(--r-md)] lg:h-80"
            />
            <span className="text-sub mt-3 block font-semibold">{KIND_NAMES[id]}</span>
          </Link>
        ))}
      </nav>
    </DeskSection>
  );
}
