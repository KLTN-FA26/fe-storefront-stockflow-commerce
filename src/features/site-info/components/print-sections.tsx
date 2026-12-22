"use client";

import {
  ContentTable,
  DataLoading,
  DataUnavailable,
  MethodDiagram,
} from "@/components/storefront/content";
import { INK_DOTS } from "@/components/storefront/home/cup-demo-artwork";
import { PRINT_METHODS, type MethodProfile } from "@/content/pages/print-methods";

import { usePrintFacts } from "../queries";
import { methodColumns, optionRows, productTypeRows, type MethodColumn } from "../selectors";

import type { ReactNode } from "react";

/**
 * The print sections of the public pages. Every figure comes from the print configuration through the back end
 * (`GET /public/print-facts`), never from this code: staff change methods and minimums on the print-method screen.
 * Without the figures the page still says how each method works, and one line says the figures are missing.
 */

/** The wording the product page and the print-method page share: indicative figures, the quote decides. */
export const PRINT_TERMS_NOTE =
  "Số liệu tham khảo của từng công nghệ in; chúng tôi vẫn nhận đơn hàng có số lượng ít hơn. Thời gian in không phải thời hạn giao hàng: lịch giao hàng được ghi trong hợp đồng.";

const label =
  "text-ink-secondary text-note w-[13%] py-[clamp(0.625rem,1.4svh,1.125rem)] pr-4 text-left align-top font-medium";
const cell = "py-[clamp(0.625rem,1.4svh,1.125rem)] pr-6 align-top";

/** One dot per colour a method can lay, in the inks of the opening cup, so the difference shows before the number is read. */
function Colours({ count }: { count: number }) {
  return (
    <span className="flex items-center gap-3">
      <span className="text-section font-semibold tabular-nums">{count}</span>
      <span aria-hidden="true" className="flex gap-1">
        {INK_DOTS.slice(0, count).map((colour) => (
          <span
            key={colour}
            className="border-ink-primary/45 size-3.5 rounded-full border"
            style={{ background: colour }}
          />
        ))}
      </span>
    </span>
  );
}

interface Figure {
  key: string;
  label: string;
  value: (method: MethodColumn) => ReactNode;
}

const TONES: readonly Figure[] = [
  {
    key: "colours",
    label: "Số màu tối đa",
    value: (method) => (method.maxColours === null ? null : <Colours count={method.maxColours} />),
  },
  { key: "white", label: "Mực trắng", value: (method) => method.whiteInk },
  { key: "note", label: "Ghi chú", value: (method) => method.note },
];

const strong = (value: string | null) =>
  value === null ? null : <span className="font-semibold tabular-nums">{value}</span>;

const AMOUNTS: readonly Figure[] = [
  { key: "quantity", label: "Số lượng nên đặt", value: (method) => strong(method.quantity) },
  { key: "days", label: "Thời gian in", value: (method) => strong(method.days) },
];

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
      <tr key={figure.key} className="border-border-default border-t">
        <th scope="row" className={label}>
          {figure.label}
        </th>
        {methods.map((method) => (
          <td key={method.code} className={cell}>
            {figure.value(method) ?? <span className="text-ink-tertiary">Chưa có số liệu</span>}
          </td>
        ))}
      </tr>
    ));
}

/** The words of the page for a method the back end sends; a method it does not know shows its figures alone. */
const profileOf = (code: string): MethodProfile | undefined =>
  PRINT_METHODS.methods.find((method) => method.code === code);

/**
 * The methods side by side: how each prints, what it suits, then the figures. The columns are the configuration's
 * methods; before it answers, or when it does not, the methods the page describes.
 */
export function PrintComparison() {
  const { data, isPending, refetch } = usePrintFacts();
  const known = methodColumns(data);
  const ready = known.length > 0;
  const methods = ready ? known : PRINT_METHODS.methods.map(({ code, name }) => ({ code, name }));
  const words = methods.map(({ code }) => profileOf(code));
  return (
    <div>
      <table className="text-support w-full table-fixed border-collapse">
        <caption className="sr-only">So sánh các công nghệ in</caption>
        <thead>
          <tr>
            <td className="w-[13%]" />
            {methods.map(({ code, name }, index) => {
              const profile = words[index];
              return (
                <th key={code} scope="col" className="pr-6 pb-3 text-left align-bottom">
                  {profile ? (
                    <MethodDiagram
                      code={profile.code}
                      className="text-ink-primary mb-3 w-[clamp(9.5rem,24svh,14rem)]"
                    />
                  ) : null}
                  <span className="heading-page-small">{name}</span>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody className="text-ink-primary">
          <tr className="border-ink-primary border-t">
            <th scope="row" className={label}>
              Nguyên lý in
            </th>
            {words.map((profile, index) => (
              <td key={methods[index]?.code} className={cell}>
                {profile?.how}
              </td>
            ))}
          </tr>
          {ready ? <FigureRows figures={TONES} methods={known} /> : null}
        </tbody>
        <tbody
          id={PRINT_METHODS.minimums.id}
          aria-label={PRINT_METHODS.minimums.title}
          className="text-ink-primary scroll-mt-[calc(var(--header-h)+1rem)]"
        >
          {ready ? (
            <FigureRows figures={AMOUNTS} methods={known} />
          ) : (
            <tr className="border-border-default border-t">
              <th scope="row" className={label}>
                Số màu, số lượng, thời gian
              </th>
              <td colSpan={methods.length} className={cell}>
                {isPending ? (
                  <DataLoading label="Đang tải số liệu của từng công nghệ in" />
                ) : (
                  <DataUnavailable onRetry={() => void refetch()}>
                    Chưa tải được số màu, số lượng nên đặt và thời gian in. Nhân viên kinh doanh
                    cung cấp các thông tin này khi lập báo giá.
                  </DataUnavailable>
                )}
              </td>
            </tr>
          )}
        </tbody>
      </table>
      {ready ? (
        <p className="text-ink-secondary border-border-default text-support border-t pt-3">
          {PRINT_TERMS_NOTE}
        </p>
      ) : null}
    </div>
  );
}

/** The matrix product type x method, each cell the layouts it prints. */
export function PrintMatrix() {
  const { data, isPending, refetch } = usePrintFacts();
  const rows = optionRows(data);
  const methods = data?.methods ?? [];
  if (rows.length === 0 || methods.length === 0) {
    return isPending ? (
      <DataLoading lines={4} label="Đang tải loại sản phẩm và công nghệ in" />
    ) : (
      <DataUnavailable onRetry={() => void refetch()}>
        Chưa tải được bảng loại sản phẩm và công nghệ in. Công cụ thiết kế chỉ cho phép chọn công
        nghệ in phù hợp với sản phẩm đang thiết kế.
      </DataUnavailable>
    );
  }
  return (
    <ContentTable
      caption="Loại sản phẩm và công nghệ in, theo vị trí hình in"
      head={["Loại sản phẩm", ...methods.map((method) => method.name)]}
      rows={rows.map((row) => [
        row.name,
        ...methods.map((method) => row.layouts[method.code] ?? "Không áp dụng"),
      ])}
    />
  );
}

/** "In lụa, in offset": the names are sentence starts in the configuration, and only the first one starts one here. */
const inSentence = (names: readonly string[]) =>
  names
    .map((name, index) => (index ? name.charAt(0).toLowerCase() + name.slice(1) : name))
    .join(", ");

/** The product types the configuration offers, each with the methods that print it (the materials page). */
export function ProductTypes() {
  const { data, isPending, refetch } = usePrintFacts();
  const rows = productTypeRows(data);
  if (rows.length === 0) {
    return isPending ? (
      <DataLoading lines={4} label="Đang tải loại sản phẩm nhận in" />
    ) : (
      <DataUnavailable onRetry={() => void refetch()}>
        Chưa tải được danh sách công nghệ in của từng loại sản phẩm.
      </DataUnavailable>
    );
  }
  return (
    <ContentTable
      caption="Loại sản phẩm nhận in và công nghệ in tương ứng"
      head={["Loại sản phẩm", "Công nghệ in"]}
      rows={rows.map((row) => [
        row.name,
        row.methods.length > 0 ? inSentence(row.methods) : "Chưa có công nghệ in",
      ])}
    />
  );
}
