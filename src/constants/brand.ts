// Ported from stockflow-ui/src/constants/brand.ts

export const BRAND = {
  logoSrc: "/logo.webp",
  iconSrc: "/logo-192.png",
  name: "StockFlowCommerce",
  wordmark: {
    primary: "Stock",
    accent: "Flow",
    suffix: "Commerce",
  },
  logoAlt: "StockFlowCommerce",
} as const;

export const BRAND_ASPECT = {
  full: 1,
  mark: 1,
} as const;
