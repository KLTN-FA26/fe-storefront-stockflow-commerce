import { PRINT_SAMPLE_LABELS } from "./print-samples";
import { STORE_ROUTES } from "./routes";
import { SITE_PAGES } from "./site-pages";

import type { Tone } from "./tones";

/**
 * The places a signed-in customer works in. Few entries and no more: everything about one order (its quote, contract,
 * payments, samples, delivery, invoices, returns) is in that order, and the company's own details are behind its name.
 * Each place has one colour, in the header, on its cover and on its marks, so the colour already says where one is.
 */
export interface DeskPlace {
  href: string;
  label: string;
  tone: DeskTone;
}

/** The colours that carry a whole page (`[data-ground]` in globals.css); white is a sheet over one (desk-frame.tsx). */
export type DeskTone = Extract<
  Tone,
  "moss" | "indigo" | "brick" | "coffee" | "wine" | "white" | "slate"
>;

export const DESK_PLACES = {
  orders: { href: STORE_ROUTES.account.orders.list, label: "Đơn hàng", tone: "moss" },
  projects: { href: STORE_ROUTES.design.projects, label: "Dự án thiết kế", tone: "slate" },
  catalog: { href: STORE_ROUTES.catalog.list, label: "Danh mục đặt in", tone: "white" },
  payments: { href: STORE_ROUTES.account.payments, label: "Thanh toán", tone: "indigo" },
} as const satisfies Record<string, DeskPlace>;

/** What belongs to the company itself, behind the customer's name in the header. */
export const COMPANY_PLACES = [
  { href: STORE_ROUTES.account.home, label: "Thông tin công ty", tone: "coffee" },
  { href: STORE_ROUTES.account.addresses, label: "Sổ địa chỉ", tone: "coffee" },
  { href: STORE_ROUTES.account.security, label: "Mật khẩu", tone: "coffee" },
] as const satisfies readonly DeskPlace[];

/**
 * The lists that belong to the orders, on the foot of their page: what comes before an order, what one approves while it
 * is printed, and what goes back. Everything else about an order is in the order.
 */
export const ORDER_LISTS = [
  { href: STORE_ROUTES.account.orders.list, label: "Đơn hàng" },
  { href: STORE_ROUTES.account.quotes.list, label: "Báo giá" },
  { href: STORE_ROUTES.printSamples.list, label: PRINT_SAMPLE_LABELS.navLabel },
  { href: STORE_ROUTES.account.returns.list, label: "Trả hàng" },
] as const;

const under = ({ href: place, tone }: DeskPlace, hrefs: readonly string[]) =>
  hrefs.map((href) => ({ href, tone, place }));

/** Every address of the customer's pages, its colour and the place of the header it belongs to, the closest first. */
const GROUNDS: readonly { href: string; tone: DeskTone; place?: string }[] = [
  ...under(
    DESK_PLACES.orders,
    ORDER_LISTS.map(({ href }) => href),
  ),
  { href: STORE_ROUTES.chat.list, tone: DESK_PLACES.orders.tone },
  ...under(DESK_PLACES.payments, [STORE_ROUTES.account.invoices, DESK_PLACES.payments.href]),
  ...under(DESK_PLACES.projects, [DESK_PLACES.projects.href]),
  // The products page shows the catalogue, and is its entry in the menu.
  ...under({ ...DESK_PLACES.catalog, href: SITE_PAGES.products.href }, [
    DESK_PLACES.catalog.href,
    STORE_ROUTES.catalog.search,
  ]),
  // Asked for on the company's own page, and answered there.
  { href: "/credit-requests", tone: "coffee", place: STORE_ROUTES.account.home },
  // Public: whoever holds a signed contract reads it there, and it is a paper of an order.
  { href: "/xac-minh-hop-dong", tone: DESK_PLACES.orders.tone },
  // Last, and the account's own page last of them: most pages above lie under it.
  ...COMPANY_PLACES.toReversed().map((place) => ({ ...place, place: place.href })),
];

const groundAt = (pathname: string | null | undefined) =>
  pathname
    ? GROUNDS.find(({ href }) => pathname === href || pathname.startsWith(`${href}/`))
    : undefined;

/** The colour of a customer's page by its address; null for a page of another kind (the design tool, a public page). */
export const deskToneAt = (pathname: string | null | undefined): DeskTone | null =>
  groundAt(pathname)?.tone ?? null;

/** The place a page belongs to: a quote, a sample and a return are found among the orders. */
export const deskPlaceAt = (pathname: string | null | undefined): string | null =>
  groundAt(pathname)?.place ?? null;
