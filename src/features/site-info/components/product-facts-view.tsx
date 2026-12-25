import { ContentLink } from "@/components/storefront/content/rich-text";

import { productFacts } from "../selectors";

import type { PrintFactsViewProps } from "./print-facts-view-props";

type Methods = NonNullable<ReturnType<typeof productFacts>>["methods"];

/** The methods side by side under one another's heads; `whole` where they are the same for all the products above. */
function MethodsTable({ methods, whole }: { methods: Methods; whole: boolean }) {
  const head = whole ? "text-support text-left font-normal" : "sr-only";
  const value = whole ? "text-read" : "text-support";
  const name = whole ? "heading-page text-section" : "text-lead font-semibold";
  // White ink is a reason to take one rather than another only where they differ in it.
  const inks = new Set(methods.map(({ whiteInk }) => whiteInk)).size > 1;
  const rows = [
    ["Vùng in", "area"] as const,
    ...(inks ? [["Mực in", "whiteInk"] as const] : []),
    ["Số lượng nên đặt", "quantity"] as const,
    ["Thời gian in", "days"] as const,
  ];
  return (
    <table className="w-full table-fixed tabular-nums">
      <thead>
        <tr className="align-baseline">
          <th scope="row" className={head}>
            Công nghệ in
          </th>
          {methods.map((method) => (
            <th key={method.code} scope="col" className={`${name} text-left`}>
              {method.name}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map(([title, key]) => (
          <tr key={key} className="align-baseline">
            <th scope="row" className={head}>
              {title}
            </th>
            {methods.map((method) => (
              <td key={method.code} className={value}>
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
  if (each.every((methods) => JSON.stringify(methods) === JSON.stringify(first)))
    return <MethodsTable methods={first} whole />;
  return (
    <div className="grid grid-cols-2 gap-x-16">
      {each.map((methods, index) => (
        <MethodsTable key={index} methods={methods} whole={false} />
      ))}
    </div>
  );
}
