"use client";

import { ContentSection, ContentTable } from "@/components/storefront/content";

import { usePrintFacts } from "../queries";
import { methodRows, minimumRows, optionRows, productTypeRows } from "../selectors";

import type { ReactNode } from "react";

/**
 * The print sections of the public pages. Every figure comes from the print configuration through the back end
 * (`GET /public/print-facts`), never from this code: staff change methods and minimums on the print-method screen.
 * Each section draws nothing, heading included, while the data is missing; a column no method fills is left out.
 */

interface SectionProps {
  id: string;
  title: string;
}

const dash = (value: string | null) => value ?? "";

function Note({ children }: { children: ReactNode }) {
  return <p className="text-read text-ink-secondary mt-5">{children}</p>;
}

export function PrintMethodsSection({ id, title }: SectionProps) {
  const { data } = usePrintFacts();
  const rows = methodRows(data);
  if (rows.length === 0) return null;
  const columns = [
    { head: "Số màu tối đa", cell: (row: (typeof rows)[number]) => row.colours },
    { head: "Mực trắng", cell: (row: (typeof rows)[number]) => row.whiteInk },
    { head: "Ghi chú", cell: (row: (typeof rows)[number]) => row.note },
  ].filter((column) => rows.some((row) => column.cell(row) !== null));
  return (
    <ContentSection id={id} title={title}>
      <ContentTable
        caption="So sánh các cách in"
        head={["Cách in", ...columns.map((column) => column.head)]}
        rows={rows.map((row) => [row.name, ...columns.map((column) => dash(column.cell(row)))])}
      />
    </ContentSection>
  );
}

/** The wording the product page and the print-method page share: indicative figures, the quote decides. */
export const PRINT_TERMS_NOTE =
  "Số tham khảo của từng cách in: đơn ít hơn vẫn được nhận, ngày giao không tính từ đây. Số lượng và lịch giao của đơn ghi trong báo giá.";

export function PrintMinimumsSection({ id, title }: SectionProps) {
  const { data } = usePrintFacts();
  const rows = minimumRows(data);
  if (rows.length === 0) return null;
  return (
    <ContentSection id={id} title={title}>
      <ContentTable
        caption="Số lượng nên đặt và thời gian in theo cách in"
        head={["Cách in", "Số lượng nên đặt", "Thời gian in"]}
        rows={rows.map((row) => [row.name, dash(row.quantity), dash(row.days)])}
      />
      <Note>{PRINT_TERMS_NOTE}</Note>
    </ContentSection>
  );
}

export function PrintOptionsSection({ id, title }: SectionProps) {
  const { data } = usePrintFacts();
  const rows = optionRows(data);
  const methods = data?.methods ?? [];
  if (rows.length === 0 || methods.length === 0) return null;
  return (
    <ContentSection id={id} title={title}>
      <ContentTable
        caption="Loại hàng và cách in, theo bố cục in được"
        head={["Loại hàng", ...methods.map((method) => method.name)]}
        rows={rows.map((row) => [
          row.name,
          ...methods.map((method) => row.layouts[method.code] ?? "Không in"),
        ])}
      />
    </ContentSection>
  );
}

/** The product types the configuration offers, each with the methods that print it (the materials page). */
export function ProductTypesSection({ id, title }: SectionProps) {
  const { data } = usePrintFacts();
  const rows = productTypeRows(data);
  if (rows.length === 0) return null;
  return (
    <ContentSection id={id} title={title}>
      <ContentTable
        caption="Loại hàng nhận in và cách in được"
        head={["Loại hàng", "In được bằng"]}
        rows={rows.map((row) => [
          row.name,
          row.methods.length > 0 ? row.methods.join(", ") : "Chưa có cách in",
        ])}
      />
    </ContentSection>
  );
}
