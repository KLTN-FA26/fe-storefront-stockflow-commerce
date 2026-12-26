"use client";

import Link from "next/link";

import { COMPANY_PLACES, deskPlaceAt } from "@/constants/desk-pages";
import { usePagePath } from "@/hooks/use-page-path";

import { DeskCover, DeskTitle, deskColumn, deskTab } from "./desk-page";

import type { ReactNode } from "react";

/** The company's own pages, reached from its name in the header: one cover, the three of them on its foot. */
export function CompanyFrame({
  title,
  head,
  children,
}: {
  title: string;
  head?: ReactNode;
  children: ReactNode;
}) {
  const pathname = usePagePath();
  const place = deskPlaceAt(pathname);
  return (
    <div data-full="">
      <DeskCover
        tone="coffee"
        foot={
          <nav aria-label="Trang của công ty" className="-mx-1 flex gap-7 overflow-x-auto px-1">
            {COMPANY_PLACES.map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                aria-current={href === pathname ? "page" : href === place ? "true" : undefined}
                className={deskTab}
              >
                {label}
              </Link>
            ))}
          </nav>
        }
      >
        <DeskTitle>{title}</DeskTitle>
        {head ? <div className="mt-1">{head}</div> : null}
      </DeskCover>
      <div className={`${deskColumn} pt-10 pb-20`}>{children}</div>
    </div>
  );
}
