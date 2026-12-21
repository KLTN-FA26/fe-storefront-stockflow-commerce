/**
 * The public content pages (plan SO-DO-TRANG.md §1, owner brief 22/12/2026): the one list the session guard, the
 * header, the footer, the sitemap and robots read, so a page added here is open to visitors and listed everywhere.
 */

export const SITE_PAGES = {
  about: { href: "/gioi-thieu", label: "Về chúng tôi" },
  products: { href: "/san-pham", label: "Sản phẩm nhận in" },
  materials: { href: "/chat-lieu", label: "Chất liệu" },
  printMethods: { href: "/phuong-phap-in", label: "Cách in" },
  designGuide: { href: "/huong-dan-thiet-ke", label: "Gửi thiết kế" },
  printSamples: { href: "/mau-in-thu", label: "Mẫu in thử" },
  orderProcess: { href: "/quy-trinh-dat-hang", label: "Quy trình đặt in" },
  payment: { href: "/thanh-toan", label: "Thanh toán" },
  cancellation: { href: "/huy-don", label: "Huỷ đơn" },
  delivery: { href: "/giao-hang", label: "Giao hàng" },
  returns: { href: "/tra-hang-khieu-nai", label: "Trả hàng và khiếu nại" },
  terms: { href: "/dieu-khoan", label: "Điều khoản giao dịch" },
  privacy: { href: "/bao-mat", label: "Bảo vệ dữ liệu cá nhân" },
  faq: { href: "/cau-hoi-thuong-gap", label: "Câu hỏi thường gặp" },
  contact: { href: "/lien-he", label: "Liên hệ" },
} as const;

export type SitePageKey = keyof typeof SITE_PAGES;
export type SitePage = (typeof SITE_PAGES)[SitePageKey];

export const SITE_PAGE_LIST: readonly SitePage[] = Object.values(SITE_PAGES);

/** The policy pages, in the order the header's "Chính sách" menu and the footer list them. */
export const POLICY_PAGES: readonly SitePage[] = [
  SITE_PAGES.payment,
  SITE_PAGES.cancellation,
  SITE_PAGES.delivery,
  SITE_PAGES.returns,
  SITE_PAGES.terms,
  SITE_PAGES.privacy,
];

/** What a signed-in customer finds under "Hướng dẫn" in the header (SO-DO-TRANG.md §4.1). */
export const GUIDE_PAGES: readonly SitePage[] = [
  SITE_PAGES.orderProcess,
  SITE_PAGES.printMethods,
  SITE_PAGES.designGuide,
  SITE_PAGES.printSamples,
  SITE_PAGES.payment,
  SITE_PAGES.cancellation,
  SITE_PAGES.delivery,
  SITE_PAGES.returns,
  SITE_PAGES.faq,
];

/** Pages a visitor opens without signing in, besides the content pages: the home page and the account request. */
const OTHER_PUBLIC_PATHS = ["/", "/mo-tai-khoan"] as const;

const PUBLIC_PATHS: ReadonlySet<string> = new Set([
  ...OTHER_PUBLIC_PATHS,
  ...SITE_PAGE_LIST.map((page) => page.href),
]);

/** The public check of a contract by the code on its signing certificate (BE ContractVerificationController). */
const CONTRACT_VERIFICATION = /^\/xac-minh-hop-dong\/[^/]+\/?$/;

/** Whether a visitor may open `pathname` without a session. A trailing slash reads as the same page. */
export function isPublicPath(pathname: string): boolean {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  return PUBLIC_PATHS.has(path) || CONTRACT_VERIFICATION.test(pathname);
}

/** The static public pages for the sitemap: the home page, the account request and every content page. */
export const SITEMAP_PATHS: readonly string[] = [...PUBLIC_PATHS];

/** Areas that need a session; robots keeps crawlers out of them. */
export const PRIVATE_PATH_PREFIXES = [
  "/account",
  "/design",
  "/catalog",
  "/chat",
  "/my-designs",
  "/einvoices",
  "/search",
  "/credit-requests",
  "/login",
  "/portal",
] as const;
