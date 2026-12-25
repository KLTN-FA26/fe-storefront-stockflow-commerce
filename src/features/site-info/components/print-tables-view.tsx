import { DataLoading, DataUnavailable } from "@/components/storefront/content/data-state";
import { LayoutSheet } from "@/components/storefront/content/methods/layout-sheet";
import { PRINT_METHODS } from "@/content/pages/print-methods";

import { layoutGoods, lowerFirst } from "../selectors";

import type { PrintFactsViewProps } from "./print-facts-view-props";

/** The three places a print can take, each on a cup's wall laid flat, with the goods and the methods that allow it. */
export function PrintMatrixView({ facts, isPending = false, onRetry }: PrintFactsViewProps) {
  const layouts = PRINT_METHODS.layouts.items.map((layout) => ({
    ...layout,
    offers: layoutGoods(facts, layout.code),
  }));
  const ready = layouts.some(({ offers }) => offers.length > 0);
  return (
    <>
      <ul className="grid grid-cols-3">
        {layouts.map(({ code, name, text, offers }) => (
          <li key={code} className="text-center">
            <LayoutSheet code={code} />
            <h3 className="heading-page text-section">{name}</h3>
            <p className="text-support text-ink-secondary">{text}</p>
            {offers.length > 0 ? (
              <dl className="text-support mt-5 space-y-1">
                {offers.map(({ goods, methods }) => (
                  <div key={goods}>
                    <dt className="inline font-semibold">{`${goods}: `}</dt>
                    <dd className="inline">{lowerFirst(methods)}</dd>
                  </div>
                ))}
              </dl>
            ) : null}
          </li>
        ))}
      </ul>
      {ready ? null : isPending ? (
        <DataLoading label="Đang tải loại sản phẩm và công nghệ in" />
      ) : (
        <DataUnavailable onRetry={onRetry} className="mt-6">
          Chưa tải được danh sách sản phẩm và công nghệ in của từng vị trí.
        </DataUnavailable>
      )}
    </>
  );
}
