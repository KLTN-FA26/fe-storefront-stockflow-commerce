import { DataLoading, DataUnavailable } from "@/components/storefront/content/data-state";
import { cssOf, DOTTED, LAID } from "@/components/storefront/content/methods/ink";
import { Skins } from "@/components/storefront/content/methods/skins";
import { INK_DOTS } from "@/components/storefront/home/cup-demo-artwork";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import { PRINT_METHODS, type MethodProfile } from "@/content/pages/print-methods";

import { lowerFirst, methodColumns, type MethodColumn } from "../selectors";

import type { PrintFactsViewProps } from "./print-facts-view-props";
import type { ReactNode } from "react";

/** The words of the page for a method the back end sends; a method it does not know shows its figures alone. */
const profileOf = (code: string): MethodProfile | undefined =>
  PRINT_METHODS.methods.find((method) => method.code === code);

/** What a buyer compares first is the column's large figure. */
const Quantity = ({ from }: { from: number }) => (
  <>
    <span className="block">Nên đặt từ</span>{" "}
    <span className="flex items-baseline gap-x-2">
      <span className="text-page-title -ml-[0.04em] leading-none font-semibold tracking-[-0.03em] tabular-nums">
        {formatNumber(from)}
      </span>{" "}
      <span className="text-lead">cái</span>
    </span>
  </>
);

/**
 * One disc an ink: those the picture over it is printed in, then others the method could lay beside them. The four a
 * picture is made of dot by dot stand together, apart from the rest.
 */
function Colours({ code, count }: { code: string; count: number }) {
  const known = profileOf(code)?.code ?? "SCREEN";
  const laid = LAID[known].map(cssOf);
  const inks = [...laid, ...INK_DOTS.filter((ink) => !laid.includes(ink))].slice(0, count);
  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <span aria-hidden="true" data-discs={code} className="flex gap-1.5">
        {inks.map((ink, index) => (
          <span
            key={ink}
            className={cn(
              "size-4 rounded-full transition-opacity duration-200 2xl:size-5",
              DOTTED.has(known) && index === 4 && "ml-2",
            )}
            style={{ background: ink }}
          />
        ))}
      </span>
      Tối đa {count} màu
    </span>
  );
}

interface Figure {
  key: string;
  label: string;
  value: (method: MethodColumn) => ReactNode;
}

const AMOUNTS: readonly Figure[] = [
  {
    key: "quantity",
    label: "Số lượng nên đặt",
    value: ({ quantity }) => (quantity === null ? null : <Quantity from={quantity} />),
  },
  {
    key: "days",
    label: "Thời gian in",
    value: ({ days }) => (days === null ? null : `In ${lowerFirst(days)}`),
  },
];
const TONES: readonly Figure[] = [
  {
    key: "colours",
    label: "Số màu tối đa",
    value: ({ code, maxColours }) =>
      maxColours === null ? null : <Colours code={code} count={maxColours} />,
  },
  { key: "white", label: "Mực trắng", value: (method) => method.whiteInk },
  { key: "note", label: "Ghi chú", value: (method) => method.note },
];

/** A column's words stand in one block under the middle of its picture. */
const Block = ({
  className,
  children,
}: {
  className?: string | undefined;
  children: ReactNode;
}) => <div className={cn("mx-auto max-w-[21.5rem]", className)}>{children}</div>;
const cell = "px-6 text-left align-top font-normal";

/** The name of a row is for whoever hears the table; to the eye every figure says itself what it is. */
const RowName = ({ children }: { children: string }) => (
  <th scope="row" className="p-0">
    <span className="sr-only">{children}</span>
  </th>
);

function FigureRows({
  figures,
  methods,
}: {
  figures: readonly Figure[];
  methods: readonly MethodColumn[];
}) {
  return figures
    .filter((figure) => methods.some((method) => figure.value(method) !== null))
    .map((figure) => (
      <tr key={figure.key}>
        <RowName>{figure.label}</RowName>
        {methods.map((method) => (
          <td key={method.code} className={cell}>
            <Block>{figure.value(method) ?? "Chưa có số liệu"}</Block>
          </td>
        ))}
      </tr>
    ));
}

/**
 * The methods side by side: the skin of the orange each has printed, the figures, how it prints. The columns are the
 * configuration's methods; before it answers, or when it does not, the methods the page describes.
 */
export function PrintComparisonView({ facts, isPending = false, onRetry }: PrintFactsViewProps) {
  const known = methodColumns(facts);
  const ready = known.length > 0;
  const methods = ready ? known : PRINT_METHODS.methods.map(({ code, name }) => ({ code, name }));
  return (
    <>
      <Skins codes={methods.map(({ code }) => profileOf(code)?.code ?? null)} />
      <table className="text-support mt-[clamp(0.875rem,2.2svh,1.75rem)] w-full table-fixed border-collapse">
        <caption className="sr-only">{PRINT_METHODS.compare.title}</caption>
        <thead>
          <tr>
            <td className="w-0 p-0" />
            {methods.map(({ code, name }) => (
              <th key={code} scope="col" className={cell}>
                <Block className="heading-page text-section">{name}</Block>
              </th>
            ))}
          </tr>
        </thead>
        <tbody id={PRINT_METHODS.minimums.id} aria-label={PRINT_METHODS.minimums.title}>
          {ready ? (
            <FigureRows figures={AMOUNTS} methods={known} />
          ) : (
            <tr>
              <RowName>Số màu, số lượng, thời gian</RowName>
              <td colSpan={methods.length} className={cell}>
                {isPending ? (
                  <DataLoading label="Đang tải số liệu của từng công nghệ in" />
                ) : (
                  <DataUnavailable onRetry={onRetry}>
                    Chưa tải được số màu, số lượng nên đặt và thời gian in. Nhân viên kinh doanh
                    cung cấp các thông tin này khi lập báo giá.
                  </DataUnavailable>
                )}
              </td>
            </tr>
          )}
        </tbody>
        {ready ? (
          <tbody className="[&>tr:first-child>td]:pt-[clamp(0.5rem,1.6svh,1rem)]">
            <FigureRows figures={TONES} methods={known} />
          </tbody>
        ) : null}
        <tbody>
          <tr>
            <RowName>Cách in</RowName>
            {methods.map(({ code }) => (
              <td key={code} className={cell}>
                <Block className="text-ink-secondary pt-3 text-pretty">
                  {profileOf(code)?.how}
                </Block>
              </td>
            ))}
          </tr>
        </tbody>
      </table>
      {/* It starts where the words of the first column do and runs on under the others. */}
      <p
        className="text-note mt-auto grid px-6 pt-4 pb-6 lg:px-0"
        style={{ gridTemplateColumns: `repeat(${methods.length}, minmax(0, 1fr))` }}
      >
        <span className="max-lg:col-span-full lg:px-6">
          <span className="mx-auto block max-w-[21.5rem] max-lg:max-w-none lg:whitespace-nowrap">
            {PRINT_METHODS.compare.note}
          </span>
        </span>
      </p>
    </>
  );
}
