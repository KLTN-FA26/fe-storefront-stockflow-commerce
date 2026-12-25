/**
 * The company's own details for Server Components: drawn on the server, and read from the browser only where the server
 * could not (`components/server-first.tsx`).
 *
 * Only what every page may carry stands here: whatever a page's server files can reach through this index is sent to
 * every visitor of the page, its styles too, drawn or not. The blocks of one page (`print-sections`, `product-facts`)
 * and the queries are imported from their own files.
 */
export {
  FooterLegalBlock,
  SellerAddress,
  SellerContacts,
  SellerDetails,
  SellerImprint,
  SellerPhone,
} from "./components/seller-blocks";
export type { PrintFacts, SellerProfile } from "./types";
