import { Fragment, type ReactNode } from "react";

import { ContentLink } from "@/components/storefront/content/rich-text";
import { cn } from "@/lib/cn";

import { productFacts } from "../selectors";

import type { PrintFactsViewProps } from "./print-facts-view-props";

type Methods = NonNullable<ReturnType<typeof productFacts>>["methods"];

/**
 * The methods side by side. One group of them where they are the same for all the products above, with the names of the
 * rows before it; else a group under each product, in one table so that their rows stand on the same lines.
 */
function MethodsTable({ groups }: { groups: readonly Methods[] }) {
  const whole = groups.length === 1;
  const value = whole ? "text-read" : "text-support";
  const name = whole ? "heading-page text-section" : "text-lead font-semibold";
  // White ink is a reason to take one rather than another only where they differ in it.
  const inks = new Set(groups.flat().map(({ whiteInk }) => whiteInk)).size > 1;
  const rows = [
    ["Vùng in", "area"] as const,
    ...(inks ? [["Mực in", "whiteInk"] as const] : []),
    ["Số lượng nên đặt", "quantity"] as const,
    ["Thời gian in", "days"] as const,
  ];
  const rowName = (title: string) =>
    whole ? (
      <th scope="row" className="text-support text-left font-normal">
        {title}
      </th>
    ) : (
      <th scope="row" className="w-0 p-0">
        <span className="sr-only">{title}</span>
      </th>
    );
  const across = (cell: (method: Methods[number]) => ReactNode) =>
    groups.map((methods, index) => (
      <Fragment key={index}>
        {index > 0 ? <td aria-hidden="true" className="w-16 p-0" /> : null}
        {methods.map(cell)}
      </Fragment>
    ));
  return (
    <table className="w-full table-fixed tabular-nums">
      <thead>
        <tr className="align-baseline">
          {rowName("Công nghệ in")}
          {across((method) => (
            <th key={method.code} scope="col" className={`${name} text-left`}>
              {method.name}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map(([title, key]) => (
          <tr key={key} className="align-baseline">
            {rowName(title)}
            {across((method) => (
              <td key={method.code} className={cn(value, !whole && "pr-4")}>
                {method[key]}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/**
 * On the products page: what the two products of a window are printed by, and what each method asks for. Everything is
 * the back end's (`GET /public/print-facts`). Said once where it is the same for both, else under each. `code` is the
 * products' codes with a space between, for the browser's own reading passes one text on (`live.tsx`).
 */
export function ProductTypeFactsView({
  facts,
  isPending = false,
  code,
}: Omit<PrintFactsViewProps, "onRetry"> & { code: string }) {
  if (isPending) {
    return (
      <p role="status" className="text-support">
        Đang tải số liệu công nghệ in.
      </p>
    );
  }
  const each = code.split(" ").map((one) => productFacts(facts, one)?.methods ?? []);
  const [first = []] = each;
  if (each.some((methods) => methods.length === 0)) {
    return (
      <p className="text-read">
        Chưa tải được số liệu công nghệ in. Xem trang{" "}
        <ContentLink href="/phuong-phap-in" plain>
          Công nghệ in
        </ContentLink>
        .
      </p>
    );
  }
  const same = each.every((methods) => JSON.stringify(methods) === JSON.stringify(first));
  return <MethodsTable groups={same ? [first] : each} />;
}
