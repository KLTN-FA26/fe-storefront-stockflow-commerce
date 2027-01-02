import { APP_ROUTES, CHAT_WITH_SALES, STORE_ROUTES } from "@/constants";
import { COMPANY_PLACES, DESK_PLACES, type DeskPlace } from "@/constants/desk-pages";
import { GUIDE_PAGES, POLICY_PAGES, SITE_PAGES, type SitePage } from "@/constants/site-pages";

export type NavLink = {
  href: string;
  label: string;
  highlight?: boolean;
};
export type FooterColumn = { title: string; links: readonly NavLink[] };

// The business sells cups and packaging printed to its wholesale customers' own designs, B2B only
// (decided 2026-10-06): a customer designs, asks for a quote, signs a contract and pays its
// installments by transfer. There is no cart, no retail category tree, no card payment.

const chatLink: NavLink = { href: STORE_ROUTES.chat.list, label: CHAT_WITH_SALES };
/** A business that is not a customer yet asks Sales for an account (KE-HOACH sales owner §10.3). */
const openAccountLink: NavLink = {
  href: APP_ROUTES.openAccount,
  label: "Mở tài khoản doanh nghiệp",
};
const toLink = ({ href, label }: DeskPlace): NavLink => ({ href, label });

/** A customer's own work: the header's second row. The catalogue is not in it: "Sản phẩm" in the first row opens it. */
export const mainLinks: NavLink[] = [
  DESK_PLACES.orders,
  DESK_PLACES.projects,
  DESK_PLACES.payments,
].map(toLink);

/** What belongs to the company itself: behind the customer's name, a group of its own in the phone menu. */
export const companyLinks: NavLink[] = COMPANY_PLACES.map(toLink);

/** The help group of the phone menu. */
export const supportLinks: NavLink[] = [chatLink, openAccountLink];

/**
 * The public pages in the main row, the same before and after signing in (owner, 22/12/2026): a customer still reads
 * them, so signing in only adds their own work beside them. The guides and the policies sit in a menu each.
 */
export const publicLinks: NavLink[] = [
  { ...SITE_PAGES.products },
  { ...SITE_PAGES.printMethods },
  { href: SITE_PAGES.orderProcess.href, label: "Quy trình" },
];
export const publicTrailingLinks: NavLink[] = [{ ...SITE_PAGES.contact }];

type Menu = { label: string; links: readonly SitePage[] };
export const policyMenu: Menu = { label: "Chính sách", links: POLICY_PAGES };
export const guideMenu: Menu = { label: "Hướng dẫn", links: GUIDE_PAGES };

/**
 * The footer's first three columns: every public page once, grouped and named as in the header. The fourth, the
 * account, depends on the session and is drawn by the footer.
 */
export const footerColumns: FooterColumn[] = [
  {
    title: "Đặt in",
    links: [
      SITE_PAGES.products,
      SITE_PAGES.printMethods,
      SITE_PAGES.orderProcess,
      SITE_PAGES.about,
      SITE_PAGES.contact,
    ],
  },
  { title: guideMenu.label, links: guideMenu.links },
  { title: policyMenu.label, links: policyMenu.links },
];

export const footerAccountColumn = {
  title: "Tài khoản",
  visitor: [{ href: APP_ROUTES.login, label: "Đăng nhập" }, openAccountLink] as NavLink[],
  /* Beside the policies of the same names each says whose it is. */
  customer: [
    ...[DESK_PLACES.orders, DESK_PLACES.payments].map(({ href, label }) => ({
      href,
      label: `${label} của tôi`,
    })),
    { ...COMPANY_PLACES[0] },
    chatLink,
  ] as NavLink[],
};

// No COD and no card: a customer pays the installments of the signed contract by bank transfer (WF-02, kltn-docs 15
// BR-01). The order page may show a VietQR code for it, only where the bank number is set: not promised here.
export const PAYMENT_LINE = "Thanh toán bằng chuyển khoản ngân hàng";
