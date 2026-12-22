import { formatNumber } from "@/lib/format";

import type { PrintFacts, PrintMethod, SellerProfile } from "./types";

export interface InfoRow {
  label: string;
  value: string;
  /** `tel:` / `mailto:` / https link when the value is a channel. */
  href?: string;
}

const tel = (value: string) => `tel:${value.replace(/[^\d+]/g, "")}`;

/** A link for a site the BE sends with or without its scheme; null for anything that is not an http(s) address. */
function siteHref(value: string): string | null {
  const url = /^https?:\/\//i.test(value) ? value : `https://${value}`;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.href : null;
  } catch {
    return null;
  }
}

/**
 * The rows of the legal block (SO-DO-TRANG.md §4.3), in that order, each only when set. Empty when the seller has no
 * legal name: a block of a tax code without a company says nothing.
 */
export function legalRows(profile: SellerProfile | undefined): InfoRow[] {
  if (!profile?.legalName) return [];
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

/** The ways to reach the company the profile carries, each only when set: support channels first. */
export function contactRows(profile: SellerProfile | undefined): InfoRow[] {
  if (!profile) return [];
  const website = profile.website ? siteHref(profile.website) : null;
  const rows: (InfoRow | null)[] = [
    profile.supportHotline
      ? { label: "Hotline", value: profile.supportHotline, href: tel(profile.supportHotline) }
      : null,
    profile.phone ? { label: "Điện thoại", value: profile.phone, href: tel(profile.phone) } : null,
    profile.supportZalo ? { label: "Zalo", value: profile.supportZalo } : null,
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
    profile.website && website ? { label: "Website", value: profile.website, href: website } : null,
  ];
  return rows.filter((row): row is InfoRow => row !== null);
}

export interface MethodColumn {
  code: string;
  name: string;
  maxColours: number | null;
  whiteInk: string | null;
  note: string | null;
  quantity: string | null;
  days: string | null;
}

/** Every method with its figures as the customer reads them, in the configuration's order. */
export function methodColumns(facts: PrintFacts | undefined): MethodColumn[] {
  return (facts?.methods ?? []).map((method: PrintMethod) => ({
    code: method.code,
    name: method.name,
    maxColours: method.maxColours,
    whiteInk: method.whiteInk === null ? null : method.whiteInk ? "Có" : "Không",
    note: method.customerNote,
    quantity: minimumText(method.minOrderQuantity),
    days: leadTimeText(method.leadTimeDays),
  }));
}

/** "Từ 5.000 cái", as the studio's print card says it; null when the method declares none. */
export const minimumText = (quantity: number | null) =>
  quantity === null ? null : `Từ ${formatNumber(quantity)} cái`;

/** "Khoảng 14 ngày": a lead time is never turned into a date. */
export const leadTimeText = (days: number | null) =>
  days === null ? null : `Khoảng ${formatNumber(days)} ngày`;

export interface MinimumRow {
  code: string;
  name: string;
  quantity: string | null;
  days: string | null;
}

/**
 * The methods that declare a minimum or a lead time, in the configuration's order; one declaring neither is left out
 * (V20270415000100). `only`, when given, keeps the methods with those codes (a product's own methods).
 */
export function minimumRows(
  facts: PrintFacts | undefined,
  only?: ReadonlySet<string>,
): MinimumRow[] {
  return (facts?.methods ?? [])
    .filter((method) => !only || only.has(method.code))
    .filter((method) => method.minOrderQuantity !== null || method.leadTimeDays !== null)
    .map((method) => ({
      code: method.code,
      name: method.name,
      quantity: minimumText(method.minOrderQuantity),
      days: leadTimeText(method.leadTimeDays),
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

const LAYOUT_ORDER = ["ONE_SIDE", "TWO_SIDES", "FULL_WRAP"];

const layoutRank = (layout: string) => {
  const at = LAYOUT_ORDER.indexOf(layout);
  return at === -1 ? LAYOUT_ORDER.length : at;
};

/** The matrix product type x method, each cell the layouts allowed, in the configuration's order. */
export function optionRows(facts: PrintFacts | undefined): OptionRow[] {
  if (!facts) return [];
  return facts.productTypes.map((type) => {
    const layouts: Record<string, string> = {};
    for (const method of facts.methods) {
      const names = [
        ...new Set(
          method.offers
            .filter((offer) => offer.productTypeCode === type.code)
            .map((offer) => offer.layout),
        ),
      ]
        .sort((a, b) => layoutRank(a) - layoutRank(b))
        .map((layout, index) => {
          const name = LAYOUT_LABEL[layout] ?? layout;
          return index === 0 ? name : name.toLowerCase();
        });
      if (names.length > 0) layouts[method.code] = names.join(", ");
    }
    return { code: type.code, name: type.name, layouts };
  });
}

export interface ProductTypeRow {
  code: string;
  name: string;
  /** The methods that print this type, by name, in the configuration's order. */
  methods: string[];
}

/** Each active product type with the methods that print it. */
export function productTypeRows(facts: PrintFacts | undefined): ProductTypeRow[] {
  if (!facts) return [];
  return facts.productTypes.map((type) => ({
    code: type.code,
    name: type.name,
    methods: facts.methods
      .filter((method) => method.offers.some((offer) => offer.productTypeCode === type.code))
      .map((method) => method.name),
  }));
}

export interface ProductFacts {
  /** Sizes with a published template, as sold; empty when none is published. */
  sizes: string[];
  methods: MinimumRow[];
}

/** What the configuration says of one product type; null when it does not carry the type. */
export function productFacts(facts: PrintFacts | undefined, code: string): ProductFacts | null {
  const type = facts?.productTypes.find((each) => each.code === code);
  if (!facts || !type) return null;
  return {
    sizes: [
      ...new Set(type.templates.flatMap(({ variantName }) => (variantName ? [variantName] : []))),
    ],
    methods: facts.methods
      .filter((method) => method.offers.some((offer) => offer.productTypeCode === code))
      .map((method) => ({
        code: method.code,
        name: method.name,
        quantity: minimumText(method.minOrderQuantity),
        days: leadTimeText(method.leadTimeDays),
      })),
  };
}
