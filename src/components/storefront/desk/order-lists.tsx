"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";

import { ORDER_LISTS } from "@/constants/desk-pages";
import { STORE_ROUTES } from "@/constants/routes";
import { usePagePath } from "@/hooks/use-page-path";
import { useWaitingCounts } from "@/lib/orders/waiting-lists";

import { CountMark } from "../count-mark";
import { PrintSampleBadge } from "../print-sample-badge";
import { deskTab } from "./desk-page";

/** How much waits for the customer in the list a tab leads to. The orders say it themselves, at the head of their page. */
function Waits({ href }: { href: string }) {
  const { quotes, returns } = useWaitingCounts();
  if (href === STORE_ROUTES.printSamples.list) return <PrintSampleBadge placement="inline" />;
  if (href === STORE_ROUTES.account.quotes.list)
    return <CountMark count={quotes} label={`${quotes} báo giá chờ Quý khách trả lời`} />;
  if (href === STORE_ROUTES.account.returns.list)
    return <CountMark count={returns} label={`${returns} yêu cầu chờ Quý khách gửi hàng về`} />;
  return null;
}

/** The orders and the three lists beside them, on the foot of each one's cover. */
export function OrderLists() {
  const pathname = usePagePath();
  const strip = useRef<HTMLElement>(null);
  // On a phone the strip is wider than the page: the list one is on is brought into sight.
  useEffect(() => {
    const nav = strip.current;
    const here = nav?.querySelector<HTMLElement>("[aria-current=page]");
    if (nav && here) nav.scrollLeft = here.offsetLeft + here.offsetWidth - nav.clientWidth;
  }, [pathname]);
  return (
    <nav
      ref={strip}
      aria-label="Đơn hàng và giấy tờ"
      className="relative -mx-1 flex gap-7 overflow-x-auto px-1"
    >
      {ORDER_LISTS.map(({ href, label }) => (
        <Link
          key={href}
          href={href}
          aria-current={href === pathname ? "page" : undefined}
          className={deskTab}
        >
          {label}
          <Waits href={href} />
        </Link>
      ))}
    </nav>
  );
}
