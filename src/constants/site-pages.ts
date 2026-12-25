import type { Tone } from "./tones";

/**
 * The public content pages (plan SO-DO-TRANG.md §1, owner brief 22/12/2026): the one list the session guard, the
 * header, the footer, the sitemap and robots read, so a page added here is open to visitors and listed everywhere.
 */

export interface SitePage {
  href: string;
  label: string;
  /** The colour the page opens on. */
  tone: Tone;
  /** What one comes for, in a few words: under the page's name in a menu and at the end of the page before it. */
  says: string;
}

const page = <Href extends string>(href: Href, label: string, tone: Tone, says: string) => ({
  href,
  label,
  tone,
  says,
});

export const SITE_PAGES = {
  about: page("/gioi-thieu", "Giới thiệu", "paper", "Công ty in ly giấy, ly nhựa và túi kraft"),
  products: page("/san-pham", "Sản phẩm", "moss", "Bốn loại ly và hai loại túi kraft"),
  materials: page(
    "/chat-lieu",
    "Chất liệu",
    "kraft",
    "Màu in trên giấy trắng, giấy kraft và nhựa trong",
  ),
  printMethods: page(
    "/phuong-phap-in",
    "Công nghệ in",
    "paper",
    "In lụa, offset khô, offset và flexo",
  ),
  designGuide: page(
    "/huong-dan-thiet-ke",
    "Hướng dẫn thiết kế",
    "clear",
    "Ảnh từ 300 DPI ở kích thước in thực tế",
  ),
  printSamples: page(
    "/mau-in-thu",
    "Duyệt mẫu in",
    "wine",
    "2 lần in mẫu miễn phí cho mỗi mặt hàng",
  ),
  orderProcess: page(
    "/quy-trinh-dat-hang",
    "Quy trình đặt hàng",
    "indigo",
    "12 bước, từ mở tài khoản đến thanh toán",
  ),
  payment: page(
    "/thanh-toan",
    "Thanh toán",
    "kraft",
    "Chuyển khoản theo từng đợt ghi trong hợp đồng",
  ),
  cancellation: page("/huy-don", "Hủy đơn hàng", "paper", "0 đồng khi chưa sản xuất hàng loạt"),
  delivery: page("/giao-hang", "Giao hàng", "ochre", "Phí vận chuyển đã gồm trong đơn giá"),
  returns: page(
    "/tra-hang-khieu-nai",
    "Trả hàng và khiếu nại",
    "brick",
    "7 ngày kể từ ngày giao để gửi yêu cầu",
  ),
  terms: page(
    "/dieu-khoan",
    "Điều khoản giao dịch",
    "coffee",
    "Dung sai, bảo hành và mức phạt mặc định",
  ),
  privacy: page("/bao-mat", "Bảo vệ dữ liệu cá nhân", "night", "Dữ liệu nào được lưu và để làm gì"),
  faq: page("/cau-hoi-thuong-gap", "Câu hỏi thường gặp", "pale", "22 câu trả lời ngắn"),
  contact: page("/lien-he", "Liên hệ", "slate", "Điện thoại, chat và địa chỉ"),
} as const satisfies Record<string, SitePage>;

export type SitePageKey = keyof typeof SITE_PAGES;

export const SITE_PAGE_LIST: readonly SitePage[] = Object.values(SITE_PAGES);

/** The one way through all of them, in the order of the header's row and its menus: each page ends on the next. */
const ORDER: readonly SitePageKey[] = [
  "products",
  "materials",
  "printMethods",
  "designGuide",
  "printSamples",
  "orderProcess",
  "payment",
  "cancellation",
  "delivery",
  "returns",
  "terms",
  "privacy",
  "faq",
  "about",
  "contact",
];

/** The page a page ends on; none after the last. */
export function nextPage(from: SitePageKey): SitePage | undefined {
  const key = ORDER[ORDER.indexOf(from) + 1];
  return key && SITE_PAGES[key];
}

/** The content page at an address; undefined for the home page and everything behind the session. */
export const sitePageAt = (pathname: string | null): SitePage | undefined =>
  SITE_PAGE_LIST.find(({ href }) => href === pathname);

/**
 * The pages made of whole screens, turned one at a time (content/page-stops.tsx). Every other page is there to be read
 * and follows the hand all the way.
 */
export const TURNED_PAGES: readonly (string | null)[] = [
  SITE_PAGES.products.href,
  SITE_PAGES.printMethods.href,
  SITE_PAGES.materials.href,
  SITE_PAGES.orderProcess.href,
  SITE_PAGES.contact.href,
];

/** The policy pages, in the order the header's "Chính sách" menu and the footer list them. */
export const POLICY_PAGES: readonly SitePage[] = [
  SITE_PAGES.payment,
  SITE_PAGES.cancellation,
  SITE_PAGES.delivery,
  SITE_PAGES.returns,
  SITE_PAGES.terms,
  SITE_PAGES.privacy,
];

/** What stands under "Hướng dẫn" in the header, for a visitor and a customer alike. */
export const GUIDE_PAGES: readonly SitePage[] = [
  SITE_PAGES.materials,
  SITE_PAGES.designGuide,
  SITE_PAGES.printSamples,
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
] as const;

/** Open without a session, but nothing a search should find: each of these pages says `noindex`. */
export const UNLISTED_PATH_PREFIXES = ["/login", "/portal", "/xac-minh-hop-dong"] as const;
