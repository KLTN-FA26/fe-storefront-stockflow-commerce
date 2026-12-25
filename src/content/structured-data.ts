import { BRAND } from "@/constants";
import { SITE_PAGES, type SitePageKey } from "@/constants/site-pages";
import { parseRich } from "@/components/storefront/content/rich-text";

import { SITE_DESCRIPTION, SITE_URL } from "./metadata";
import { SITE_TEXTS } from "./site-texts";

import type { SellerProfile } from "@/features/site-info/types";
import type { Faq } from "./pages/faq";

/** The text of a `[label](href)` string, links reduced to their labels. */
export const plainText = (text: string) =>
  parseRich(text)
    .map((part) => (typeof part === "string" ? part : part.label))
    .join("");

const COMPANY = `${SITE_URL}/#cong-ty`;
const SITE = `${SITE_URL}/#trang-web`;

/**
 * The company and the site, for the home page. The company's name, tax code, address and phone are the back end's own:
 * what it does not have is left out, never filled in.
 */
export function siteStructuredData(seller: SellerProfile | null) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": COMPANY,
        name: BRAND.shortName,
        alternateName: BRAND.name,
        url: SITE_URL,
        logo: `${SITE_URL}${BRAND.iconSrc}`,
        description: SITE_DESCRIPTION,
        legalName: seller?.legalName ?? undefined,
        taxID: seller?.taxCode ?? undefined,
        telephone: seller?.phone ?? undefined,
        address: seller?.address ?? undefined,
      },
      {
        "@type": "WebSite",
        "@id": SITE,
        name: BRAND.shortName,
        url: SITE_URL,
        inLanguage: "vi",
        publisher: { "@id": COMPANY },
      },
    ],
  };
}

const TYPES: Partial<Record<SitePageKey, string>> = {
  about: "AboutPage",
  contact: "ContactPage",
  products: "CollectionPage",
  faq: "FAQPage",
};

/** One content page: what it is, when its text changed, and its place under the home page. */
export function pageStructuredData(key: SitePageKey) {
  const { href, label } = SITE_PAGES[key];
  const { seoTitle, title, description, updated } = SITE_TEXTS[key];
  const url = `${SITE_URL}${href}`;
  return {
    "@context": "https://schema.org",
    "@type": TYPES[key] ?? "WebPage",
    "@id": url,
    url,
    name: seoTitle ?? title,
    description,
    inLanguage: "vi",
    dateModified: updated,
    isPartOf: { "@id": SITE },
    breadcrumb: {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Trang chủ", item: SITE_URL },
        { "@type": "ListItem", position: 2, name: label, item: url },
      ],
    },
  };
}

/** The FAQ page with its questions (SO-DO-TRANG.md §6), each with the whole answer the page shows. */
export function faqStructuredData({ groups }: Faq) {
  return {
    ...pageStructuredData("faq"),
    mainEntity: groups.flatMap(({ items }) =>
      items.map(({ q, before, figure = [], point, a }) => ({
        "@type": "Question",
        name: q,
        acceptedAnswer: {
          "@type": "Answer",
          text: plainText([before, ...figure, point, a].filter(Boolean).join(" ")),
        },
      })),
    ),
  };
}
