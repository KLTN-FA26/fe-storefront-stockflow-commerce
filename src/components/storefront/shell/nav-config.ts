import { APP_ROUTES, CHAT_WITH_SALES, STORE_ROUTES } from "@/constants";
import { PRINT_SAMPLE_LABELS } from "@/constants/print-samples";
import { GUIDE_PAGES, POLICY_PAGES, SITE_PAGES } from "@/constants/site-pages";

export type NavLink = {
  href: string;
  label: string;
  highlight?: boolean;
  /** Sections the link also stands for, so it reads current on their pages. */
  alsoCurrentOn?: readonly string[];
};
export type FooterColumn = { title: string; links: NavLink[] };

// The business sells cups and packaging printed to its wholesale customers' own designs, B2B only
// (decided 2026-10-06): a customer designs, asks for a quote, signs a contract and pays its
// installments by transfer. There is no cart, no retail category tree, no card payment.

const productsLink: NavLink = { href: STORE_ROUTES.catalog.list, label: "Sản phẩm" };
const projectsLink: NavLink = { href: STORE_ROUTES.design.projects, label: "Dự án thiết kế" };
/** The print samples to approve per SKU (D137); the account rail carries the waiting count. */
const printSamplesLink: NavLink = {
  href: STORE_ROUTES.printSamples.list,
  label: PRINT_SAMPLE_LABELS.navLabel,
};
const quotesLink: NavLink = { href: STORE_ROUTES.account.quotes.list, label: "Báo giá của tôi" };
const ordersLink: NavLink = { href: STORE_ROUTES.account.orders.list, label: "Đơn hàng" };
const paymentsLink: NavLink = { href: STORE_ROUTES.account.payments, label: "Thanh toán" };
const chatLink: NavLink = { href: STORE_ROUTES.chat.list, label: CHAT_WITH_SALES };
/** A business that is not a customer yet asks Sales for an account (KE-HOACH sales owner §10.3). */
const openAccountLink: NavLink = {
  href: APP_ROUTES.openAccount,
  label: "Mở tài khoản doanh nghiệp",
};

/** The header's main row: the products, then the customer's own work, design to quote. */
/** Products and design: the phone menu's first group, which lists quotes and orders under the account group instead. */
export const browseLinks: NavLink[] = [productsLink, projectsLink];

export const mainLinks: NavLink[] = [
  ...browseLinks,
  {
    href: STORE_ROUTES.account.quotes.list,
    label: "Báo giá & đơn hàng",
    alsoCurrentOn: [STORE_ROUTES.account.orders.list],
  },
];

/** The header's right-hand links on a wide screen; the chat has its own icon link with the badge. */
export const utilityLinks: NavLink[] = [];

/** The account group of the phone menu. */
export const accountLinks: NavLink[] = [
  { href: STORE_ROUTES.account.home, label: "Tài khoản" },
  quotesLink,
  printSamplesLink,
  ordersLink,
  { href: STORE_ROUTES.account.contracts, label: "Hợp đồng" },
  { href: STORE_ROUTES.account.invoices, label: "Hoá đơn" },
  paymentsLink,
];

/** The help group of the phone menu. */
export const supportLinks: NavLink[] = [chatLink, openAccountLink];

/** The anchor of the home page's "how ordering works" strip, which the footer links to. */
export const ORDER_FLOW_ANCHOR = "quy-trinh-dat-in";

/**
 * A visitor's main row (SO-DO-TRANG.md §4.1): the public pages only, every one open without signing in. The policies
 * sit in one menu.
 */
export const visitorLinks: NavLink[] = [
  { href: SITE_PAGES.products.href, label: "Sản phẩm" },
  { href: SITE_PAGES.printMethods.href, label: "Cách in" },
  { href: SITE_PAGES.orderProcess.href, label: "Quy trình" },
];
export const visitorTrailingLinks: NavLink[] = [{ ...SITE_PAGES.contact }];
export const policyMenu: { label: string; links: NavLink[] } = {
  label: "Chính sách",
  links: POLICY_PAGES.map((page) => ({ ...page })),
};

/** A customer's extra entry: how ordering works and the policies, beside their own work. */
export const guideMenu: { label: string; links: NavLink[] } = {
  label: "Hướng dẫn",
  links: GUIDE_PAGES.map((page) => ({ ...page })),
};

/**
 * The footer's first three columns (SO-DO-TRANG.md §4.2): public pages, open to a visitor. The fourth, the account,
 * depends on the session and is drawn by the footer.
 */
export const footerColumns: FooterColumn[] = [
  {
    title: "Sản phẩm và in ấn",
    links: [
      SITE_PAGES.products,
      SITE_PAGES.materials,
      SITE_PAGES.printMethods,
      SITE_PAGES.designGuide,
      SITE_PAGES.printSamples,
    ].map((page) => ({ ...page })),
  },
  {
    title: "Đặt in",
    links: [
      { ...SITE_PAGES.orderProcess },
      openAccountLink,
      { ...SITE_PAGES.faq },
      { ...SITE_PAGES.about },
      { ...SITE_PAGES.contact },
    ],
  },
  { title: "Chính sách", links: POLICY_PAGES.map((page) => ({ ...page })) },
];

export const footerAccountColumn = {
  title: "Tài khoản",
  visitor: [{ href: APP_ROUTES.login, label: "Đăng nhập" }, openAccountLink] as NavLink[],
  customer: [
    { href: STORE_ROUTES.account.home, label: "Tài khoản của tôi" },
    quotesLink,
    ordersLink,
    paymentsLink,
    chatLink,
  ] as NavLink[],
};

/** The legal links of the footer's last line. */
export const legalLinks: NavLink[] = [{ ...SITE_PAGES.terms }, { ...SITE_PAGES.privacy }];

// No COD and no card: a customer pays the installments of the signed contract by bank transfer,
// with a VietQR code (WF-02, kltn-docs 15 BR-01).
export const paymentMethods = ["Chuyển khoản ngân hàng", "VietQR"] as const;
