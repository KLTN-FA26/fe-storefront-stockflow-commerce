import Link from "next/link";

import { STORE_ROUTES } from "@/constants";
import { DealCover } from "@/components/storefront/desk/deal-cover";
import { formatDate } from "@/lib/format/date";
import { formatNumber } from "@/lib/format/number";

import { goodsOf } from "./project-goods";
import { statusMetaOf } from "./quote-request-status";
import { isPastRequest, requestSays } from "./request-words";

import type { ReactNode } from "react";
import type { Design, ProjectQuoteRequest } from "../types";

/** The list a request, and the quote it becomes, is found in. */
export const quotesPage = { href: STORE_ROUTES.account.quotes.list, label: "Báo giá" };

/**
 * The cover of a request, the one the quote will have: what it is for, where it stands, and what may still be done with
 * it. Its designs are on another page: that one is for drawing.
 */
export function RequestCover({
  request,
  designs,
  children,
}: {
  request: ProjectQuoteRequest;
  designs: readonly Design[] | undefined;
  children: ReactNode;
}) {
  const { lines, projectId, projectName, requestedAt, closedAt } = request;
  const [first] = lines;
  const others = lines.length - 1;
  return (
    <DealCover
      back={quotesPage}
      goods={lines.map(({ designId, designName }) => {
        const design = designs?.find(({ id }) => id === designId);
        return design ? goodsOf(design) : { said: [designName] };
      })}
      // One whose designs were all deleted names none any more.
      title={first?.designName ?? "Yêu cầu báo giá"}
      about={
        <>
          <p className="basis-full">
            {[
              others > 0 ? `và ${formatNumber(others)} mặt hàng khác` : null,
              `${first ? "Yêu cầu báo giá gửi" : "Gửi"} ngày ${formatDate(requestedAt)}`,
              // Drawing its quote up closes a request too: that is no end to tell.
              isPastRequest(request) && closedAt ? `đóng ngày ${formatDate(closedAt)}` : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
          <p>
            Dự án:{" "}
            <Link
              href={STORE_ROUTES.design.project(projectId)}
              className="text-ink-primary font-semibold underline underline-offset-4"
            >
              {projectName}
            </Link>
          </p>
        </>
      }
      state={statusMetaOf(request).label}
      says={requestSays(request)}
    >
      {children}
    </DealCover>
  );
}
