import Link from "next/link";

import { DeskSection } from "@/components/storefront/desk/desk-page";
import { GoodsPicture } from "@/components/storefront/desk/goods-picture";
import { STORE_ROUTES } from "@/constants";

import { kindAnchor, KINDS } from "../kinds";

import type { ReactNode } from "react";

/** What has a photograph of its own; the rest is found in the catalogue. */
const DOORS = KINDS.filter(({ id }) => id !== "OTHER");
const TITLE_ID = "kind-doors-title";

/** The way on for a search with no text yet or next to nothing found, and for a product that is gone: the goods by their kinds. */
export function KindDoors({ aside }: { aside?: ReactNode }) {
  return (
    <DeskSection id={TITLE_ID} title="Xem theo loại" aside={aside}>
      <nav
        aria-labelledby={TITLE_ID}
        className="mt-5 grid grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-4 lg:gap-x-6"
      >
        {DOORS.map(({ id, name }) => (
          <Link
            key={id}
            href={STORE_ROUTES.catalog.kind(kindAnchor(id))}
            className="block rounded-[var(--r-md)]"
          >
            <GoodsPicture
              said={[name]}
              sizes="(min-width: 64rem) 25vw, 50vw"
              className="h-44 rounded-[var(--r-md)] lg:h-64"
            />
            <span className="text-sub mt-3 block font-semibold">{name}</span>
          </Link>
        ))}
      </nav>
    </DeskSection>
  );
}
