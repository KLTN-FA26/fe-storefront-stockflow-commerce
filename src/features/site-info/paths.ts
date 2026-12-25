/**
 * The two anonymous reads of the public pages (HOP-DONG-API-B §B7: GET, permitAll, 60 a minute per IP), for the server
 * (`server.ts`) and for the browser (`api.ts`). They are listed as anonymous in `lib/api/client.ts`, so a stale token
 * never turns them into a 401.
 */
export const SITE_INFO_PATHS = {
  seller: "/public/seller",
  printFacts: "/public/print-facts",
} as const;
