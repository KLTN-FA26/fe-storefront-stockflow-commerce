import { formatNumber } from "@/lib/format";

import type { PrintFacts, PrintMethod, SellerProfile } from "./types";

export interface InfoRow {
  label: string;
  value: string;
  /** `tel:` / `mailto:` / https link when the value is a channel. */
  href?: string;
}

const tel = (value: string) => `tel:${value.replace(/[^\d+]/g, "")}`;

/**
 * The rows of the legal block (SO-DO-TRANG.md §4.3), in that order, each only when set. Empty when the seller has no
 * name: a block of a tax code without a company says nothing.
 */
export function legalRows(profile: SellerProfile | undefined): InfoRow[] {
  if (!profile?.name) return [];
  const rows: (InfoRow | null)[] = [
    profile.taxCode ? { label: "Mã số thuế", value: profile.taxCode } : null,
    profile.address ? { label: "Trụ sở", value: profile.address } : null,
    profile.representative
      ? {
          label: "Người đại diện",
          value: profile.representativeTitle
            ? `${profile.representative}, ${profile.representativeTitle}`
            : profile.representative,
        }
      : null,
  ];
  return rows.filter((row): row is InfoRow => row !== null);
}

/** The ways to reach the company the profile carries, each only when set. */
export function contactRows(profile: SellerProfile | undefined): InfoRow[] {
  if (!profile) return [];
  const rows: (InfoRow | null)[] = [
    profile.hotline
      ? { label: "Hotline", value: profile.hotline, href: tel(profile.hotline) }
      : null,
    profile.phone ? { label: "Điện thoại", value: profile.phone, href: tel(profile.phone) } : null,
    profile.zalo ? { label: "Zalo", value: profile.zalo } : null,
    profile.supportEmail
      ? {
          label: "Email hỗ trợ",
          value: profile.supportEmail,
          href: `mailto:${profile.supportEmail}`,
        }
      : null,
    profile.email
      ? { label: "Email", value: profile.email, href: `mailto:${profile.email}` }
      : null,
  ];
  return rows.filter((row): row is InfoRow => row !== null);
}

const decimal = (value: number) => value.toLocaleString("vi-VN", { maximumFractionDigits: 2 });

/** "0,35 mm", or null when the method does not declare it. */
export function mm(value: number | null): string | null {
  return value === null ? null : `${decimal(value)} mm`;
}

export function pt(value: number | null): string | null {
  return value === null ? null : `${decimal(value)} pt`;
}

const TONE_LABEL: Readonly<Record<string, string>> = {
  SOLID: "Mảng màu đặc",
  PHOTO: "Ảnh và chuyển sắc",
};

export interface MethodRow {
  code: string;
  name: string;
  colours: string | null;
  whiteInk: string | null;
  whiteCounts: boolean;
  tone: string | null;
  line: string | null;
  text: string | null;
  reverse: string | null;
}

export function methodRows(facts: PrintFacts | undefined): MethodRow[] {
  return (facts?.methods ?? []).map((method: PrintMethod) => {
    const reverseLine = mm(method.minReverseLineMm);
    const reverseText = pt(method.minReverseTextPt);
    return {
      code: method.code,
      name: method.name,
      colours: method.maxColours === null ? null : String(method.maxColours),
      whiteInk: method.whiteInk === null ? null : method.whiteInk ? "Có" : "Không",
      whiteCounts: method.whiteInk === true && method.whiteCounts === true,
      tone: method.toneMode ? (TONE_LABEL[method.toneMode] ?? null) : null,
      line: mm(method.minLineMm),
      text: pt(method.minTextPt),
      reverse:
        reverseLine && reverseText
          ? `${reverseLine}, ${reverseText}`
          : (reverseLine ?? reverseText),
    };
  });
}

export interface MinimumRow {
  code: string;
  name: string;
  quantity: string | null;
  days: string | null;
}

/** The methods that declare a minimum or a lead time; one declaring neither is left out (V20270415000100:9). */
export function minimumRows(facts: PrintFacts | undefined): MinimumRow[] {
  return (facts?.methods ?? [])
    .filter((method) => method.minOrderQuantity !== null || method.leadTimeDays !== null)
    .map((method) => ({
      code: method.code,
      name: method.name,
      quantity:
        method.minOrderQuantity === null ? null : `Từ ${formatNumber(method.minOrderQuantity)} cái`,
      days: method.leadTimeDays === null ? null : `${method.leadTimeDays} ngày làm việc`,
    }));
}

export interface OptionRow {
  code: string;
  name: string;
  /** Per method code, the layouts this type prints in by that method, as the customer reads them. */
  layouts: Record<string, string>;
}

/** The studio's names for the layouts (features/product-design/print-labels.ts), so both read the same. */
const LAYOUT_LABEL: Readonly<Record<string, string>> = {
  ONE_SIDE: "Một mặt",
  TWO_SIDES: "Hai mặt",
  FULL_WRAP: "Quấn quanh thân",
};

const layoutLabel = (layout: string) => LAYOUT_LABEL[layout] ?? layout;

/** The matrix product type x method, each cell the layouts allowed, in the configuration's order. */
export function optionRows(facts: PrintFacts | undefined): OptionRow[] {
  if (!facts) return [];
  return facts.productTypes.map((type) => {
    const layouts: Record<string, string> = {};
    for (const method of facts.methods) {
      const names = facts.options
        .filter((o) => o.productTypeCode === type.code && o.methodCode === method.code)
        .map((o) => layoutLabel(o.layout));
      if (names.length > 0) layouts[method.code] = names.join(", ");
    }
    return { code: type.code, name: type.name, layouts };
  });
}
