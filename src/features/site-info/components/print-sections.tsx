"use client";

import { ContentSection, ContentTable } from "@/components/storefront/content";

import { usePrintFacts } from "../queries";
import { methodRows, minimumRows, optionRows } from "../selectors";

import type { ReactNode } from "react";

/**
 * The print sections of the public pages. Every figure comes from the print configuration through the back end, never
 * from this code: staff change methods, materials and minimums on the print-method screen (BE PrintMethodController,
 * V20270421000100). Each section draws nothing, heading included, while the data is missing.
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
  const whiteCounted = rows.filter((row) => row.whiteCounts).map((row) => row.name);
  return (
    <ContentSection id={id} title={title}>
      <ContentTable
        caption="So sánh các cách in"
        head={["Cách in", "Số màu tối đa", "Mực trắng", "In được", "Nét mảnh nhất", "Chữ nhỏ nhất"]}
        rows={rows.map((row) => [
          row.name,
          dash(row.colours),
          dash(row.whiteInk),
          dash(row.tone),
          dash(row.line),
          dash(row.text),
        ])}
      />
      {rows.some((row) => row.reverse) ? (
        <>
          <Note>Nét và chữ âm bản (in màu nền, để trống phần nét) có mức tối thiểu riêng:</Note>
          <ul className="text-read text-ink-primary marker:text-ink-tertiary mt-3 list-disc space-y-1 pl-6">
            {rows
              .filter((row) => row.reverse)
              .map((row) => (
                <li key={row.code} className="pl-1">
                  {row.name}: {row.reverse}
                </li>
              ))}
          </ul>
        </>
      ) : null}
      {whiteCounted.length > 0 ? (
        <Note>Mực trắng tính là một màu khi in bằng: {whiteCounted.join(", ")}.</Note>
      ) : null}
    </ContentSection>
  );
}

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
      <Note>
        Đây là mức tham khảo của từng cách in: đơn không bị từ chối vì ít hơn con số này, và ngày
        giao không tính từ nó. Số thùng tối thiểu của từng mẫu và lịch giao của đơn ghi trong báo
        giá và hợp đồng.
      </Note>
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

export function MaterialsSection({ id, title }: SectionProps) {
  const { data } = usePrintFacts();
  const types = (data?.productTypes ?? []).filter((type) => type.materials.length > 0);
  if (types.length === 0) return null;
  return (
    <ContentSection id={id} title={title}>
      <ContentTable
        caption="Chất liệu của từng loại hàng"
        head={["Loại hàng", "Chất liệu", "Lưu ý khi in"]}
        rows={types.map((type) => [
          type.name,
          type.materials.map((material) => material.name).join(", "),
          type.materials
            .map((material) => material.customerNote)
            .filter((note): note is string => Boolean(note))
            .join(" "),
        ])}
      />
    </ContentSection>
  );
}
