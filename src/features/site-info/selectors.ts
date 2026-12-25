import { PRINT_METHODS } from "@/content/pages/print-methods";
import { formatNumber } from "@/lib/format";

import type { PrintFacts, PrintMethod, PrintProductType, SellerProfile } from "./types";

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
  /** The fewest pieces it is worth setting up for: a recommendation, fewer are still taken. */
  quantity: number | null;
  days: string | null;
}

/** Every method with its figures as the customer reads them, in the configuration's order. */
export function methodColumns(facts: PrintFacts | undefined): MethodColumn[] {
  return (facts?.methods ?? []).map((method: PrintMethod) => ({
    code: method.code,
    name: method.name,
    maxColours: method.maxColours,
    whiteInk: whiteInkText(method.whiteInk),
    note: method.customerNote,
    quantity: method.minOrderQuantity,
    days: leadTimeText(method.leadTimeDays),
  }));
}

const whiteInkText = (has: boolean | null) =>
  has === null ? null : has ? "Có mực trắng" : "Không có mực trắng";

/** "Từ 5.000 cái", as the studio's print card says it; null when the method declares none. */
const minimumText = (quantity: number | null) =>
  quantity === null ? null : `Từ ${formatNumber(quantity)} cái`;

/** "Khoảng 14 ngày làm việc", as the back end counts them: a lead time is never turned into a date. */
const leadTimeText = (days: number | null) =>
  days === null ? null : `Khoảng ${formatNumber(days)} ngày làm việc`;

interface ProductMethod extends MinimumRow {
  /** Where on the product it prints: "Một mặt, hai mặt". */
  area: string;
  whiteInk: string | null;
}

interface MinimumRow {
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

/** Goods that are printed in one way, and what prints them so. */
interface LayoutGoods {
  goods: string;
  methods: string;
}

/** "Ly giấy" of "Ly giấy trắng" and "Ly giấy kraft": the first two words name the kind, the rest its make. */
const kindOf = (name: string) => name.split(" ").slice(0, 2).join(" ");

/** A name or a phrase that starts a sentence in its own place, set inside another. */
export const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

/** "In lụa, in flexo": each name starts a sentence in the configuration, and only the first one starts one here. */
const inSentence = (names: readonly string[]) =>
  names.map((name, index) => (index ? lowerFirst(name) : name)).join(", ");

/**
 * The goods of which the same is true, in the configuration's order: `saidOf` says it in names, none where there is
 * nothing to say. Goods of one kind are named by their kind once it is true of them all.
 */
function goodsBy(
  types: readonly PrintProductType[],
  saidOf: (type: PrintProductType) => readonly string[],
) {
  const taken = types.map((type) => {
    const said = saidOf(type);
    return { name: type.name, kind: kindOf(type.name), said, key: said.join("|") };
  });
  const groups = new Map<string, { names: Set<string>; said: readonly string[] }>();
  for (const { name, kind, said, key } of taken) {
    if (said.length === 0) continue;
    const family = taken.filter((each) => each.kind === kind);
    const whole = family.length > 1 && family.every((each) => each.key === key);
    const group = groups.get(key) ?? { names: new Set(), said };
    group.names.add(whole ? kind : name);
    groups.set(key, group);
  }
  return [...groups.values()].map(({ names, said }) => ({ goods: inSentence([...names]), said }));
}

const layoutsOf = (method: PrintMethod, code: string) =>
  new Set(method.offers.flatMap((o) => (o.productTypeCode === code ? [o.layout] : [])));

const areaText = (method: PrintMethod, code: string) =>
  inSentence(
    PRINT_METHODS.layouts.items
      .filter((layout) => layoutsOf(method, code).has(layout.code))
      .map(({ name }) => name),
  );

/** What is printed in a layout, and by which methods; kinds that take the same methods stand together. */
export function layoutGoods(facts: PrintFacts | undefined, layout: string): LayoutGoods[] {
  if (!facts) return [];
  return goodsBy(facts.productTypes, ({ code }) =>
    facts.methods.filter((method) => layoutsOf(method, code).has(layout)).map(({ name }) => name),
  ).map(({ goods, said }) => ({ goods, methods: inSentence(said) }));
}

/** What a method prints on one side and in no other way: "Ly giấy, túi kraft nâu"; null when there is no such thing. */
export function oneSidedGoods(
  types: readonly PrintProductType[],
  method: PrintMethod,
): string | null {
  const [only] = goodsBy(types, ({ code }) => {
    const layouts = [...layoutsOf(method, code)];
    return layouts.length === 1 && layouts[0] === "ONE_SIDE" ? layouts : [];
  });
  return only?.goods ?? null;
}

export interface ProductFacts {
  /** Sizes with a published template, as sold; empty when none is published. */
  sizes: string[];
  methods: ProductMethod[];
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
        area: areaText(method, code),
        whiteInk: whiteInkText(method.whiteInk),
        quantity: minimumText(method.minOrderQuantity),
        days: leadTimeText(method.leadTimeDays),
      })),
  };
}
