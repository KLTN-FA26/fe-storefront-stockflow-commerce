import Link from "next/link";

import { STORE_ROUTES } from "@/constants";
import { cta } from "@/components/storefront/cta";
import { GoodsPicture } from "@/components/storefront/desk/goods-picture";
import { PaperHead } from "@/components/storefront/desk/paper";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format/number";

import { printLine, productLine, stateName } from "./design-words";
import { designPanes, goodsOf } from "./project-goods";
import { isLineReturned } from "./request-words";

import type { Design, ProjectQuoteRequest } from "../types";

type Line = ProjectQuoteRequest["lines"][number];

/** Why a line keeps the quote from being written: it is not approved, or it is the customer's to mend. */
function LineState({ line }: { line: Line }) {
  if (line.designStatus === "APPROVED") return null;
  const returned = isLineReturned(line);
  return (
    <>
      <p className="mt-1 text-pretty">
        <span className={cn("font-semibold", returned && "text-warning-ink")}>
          {stateName(line.designStatus, returned)}
        </span>
        {line.returnReason ? `: ${line.returnReason}` : null}
      </p>
      {returned ? (
        <Link
          href={STORE_ROUTES.design.detail(line.designId)}
          aria-label={`Sửa bản này: ${line.designName}`}
          className={cn(cta(), "mt-3")}
        >
          Sửa bản này
        </Link>
      ) : null}
    </>
  );
}

/** What a request asks a price for, each design as it is now, and how many cartons of it. No price: there is none yet. */
export function RequestLines({
  request: { lines },
  designs,
}: {
  request: ProjectQuoteRequest;
  designs: readonly Design[] | undefined;
}) {
  const cartons = lines.reduce((sum, line) => sum + line.cartons, 0);
  const names = lines.map(({ designName }) => designName);
  return (
    <section aria-labelledby="request-lines-heading" className="space-y-5">
      <PaperHead
        id="request-lines-heading"
        title="Sản phẩm"
        number={`${formatNumber(lines.length)} mặt hàng · ${formatNumber(cartons)} thùng`}
      />
      <ul
        aria-label="Các bản trong yêu cầu"
        className="border-border-default divide-border-default divide-y border-y"
      >
        {lines.map((line) => {
          const design = designs?.find(({ id }) => id === line.designId);
          const print = design && printLine(design);
          const pieces = design?.unitsPerCarton;
          // Its code only where the name alone does not tell two lines apart.
          const twin = names.filter((name) => name === line.designName).length > 1;
          return (
            <li
              key={line.designId}
              className="grid grid-cols-[5rem_minmax(0,1fr)] gap-x-5 gap-y-2 py-5 sm:grid-cols-[7rem_minmax(0,1fr)_auto] sm:gap-x-6"
            >
              <GoodsPicture
                {...(design ? goodsOf(design) : { said: [line.designName] })}
                sizes="112px"
                className={cn(
                  "row-span-2 size-20 rounded-[var(--r-sm)] sm:row-span-1 sm:size-28",
                  designPanes,
                )}
              />
              <div className="text-note min-w-0">
                <p className="text-support font-semibold break-words">
                  <Link
                    href={STORE_ROUTES.design.detail(line.designId)}
                    className="rounded-[var(--r-sm)] underline-offset-4 hover:underline"
                  >
                    {line.designName}
                  </Link>
                </p>
                {design ? (
                  <p className="text-ink-secondary text-pretty break-words">
                    {productLine(design)}
                    {print ? `. ${print}` : null}
                  </p>
                ) : null}
                {twin && line.customerSku ? (
                  <p className="text-ink-secondary break-all">{line.customerSku}</p>
                ) : null}
                <LineState line={line} />
              </div>
              <p className="text-note tabular-nums sm:text-right">
                <span className="text-support font-semibold sm:block">
                  {formatNumber(line.cartons)} thùng
                </span>{" "}
                {pieces ? (
                  <span className="text-ink-secondary">
                    {formatNumber(line.cartons * pieces)} cái
                  </span>
                ) : null}
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
