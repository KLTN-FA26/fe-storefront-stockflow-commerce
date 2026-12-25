// Ported from stockflow-ui/src/constants/brand.ts

export const BRAND = {
  logoSrc: "/logo.webp",
  iconSrc: "/logo-192.png",
  /** The registered name, for the footer's last line and the contract's words. */
  name: "StockFlowCommerce",
  /** What the site calls itself: the wordmark, the browser's tab, a shared link. */
  shortName: "StockFlow",
  wordmark: {
    primary: "Stock",
    accent: "Flow",
    suffix: "Commerce",
  },
  logoAlt: "StockFlow",
} as const;

export const BRAND_ASPECT = {
  full: 1,
  mark: 1,
} as const;
