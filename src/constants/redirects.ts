/** A BE id in a path-to-regexp group: any case, as the BE writes it. */
const UUID = "[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}";

/**
 * Storefront redirects, applied by next.config.ts `redirects()` (tested with Next's own matcher).
 * Kept here, not inline, so the test can read them. Old /catalog/{slug} product links are
 * redirected by the route catalog/[slug]/page.tsx instead: a static /catalog/<page> added later
 * wins over that dynamic route, where a config rule would have hijacked it.
 */
export const STOREFRONT_REDIRECTS = [
  {
    // One URL for search results (SCRUM-469): /catalog?q=… opens /search?q=…; the query string
    // (q, sort, page) passes through. An empty q does not match, so /catalog?q= stays a listing.
    source: "/catalog",
    has: [{ type: "query" as const, key: "q" }],
    destination: "/search",
    permanent: false,
  },
  {
    // The BE links the handover notice to /orders/{id}; the storefront page is /account/orders/{id}.
    // Only a UUID id matches, so /orders/anything-else stays a 404.
    source: `/orders/:id(${UUID})`,
    destination: "/account/orders/:id",
    permanent: false,
  },
  {
    // The design decision notice linked /designs/{id} until R5-1 (it is /design/{id} now); the
    // notices already stored keep the old link (SF-UX-13). Only a UUID id matches.
    source: `/designs/:id(${UUID})`,
    destination: "/design/:id",
    permanent: false,
  },
  {
    // Every contract is read in the order it belongs to; the list of its own is gone (25/12/2026).
    source: "/account/contracts",
    destination: "/account/orders",
    permanent: false,
  },
  {
    // The returns policy was "Đổi trả" until 22/12/2026; it promises no exchange, so it is "Trả hàng và khiếu nại".
    // Links already shared keep working.
    source: "/doi-tra-khieu-nai",
    destination: "/tra-hang-khieu-nai",
    permanent: true,
  },
];
