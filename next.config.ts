import type { NextConfig } from "next";

import { STOREFRONT_REDIRECTS } from "./src/constants/redirects";

const API_URL = process.env.API_URL ?? "http://localhost:8080/api/v1";

const nextConfig: NextConfig = {
  devIndicators: false,
  // Inlined into the client bundle so the address hook can call the provinces API from the browser. The public
  // provinces API is the same everywhere (the back office keeps it as a constant), so a deployment that does not set
  // the variable, or sets it empty, still gets the province and ward lists instead of a form that cannot be filled.
  env: {
    VIETNAM_PROVINCES_API_URL:
      process.env.VIETNAM_PROVINCES_API_URL || "https://provinces.open-api.vn/api/v2",
  },
  async redirects() {
    return STOREFRONT_REDIRECTS;
  },
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${API_URL}/:path*`,
      },
    ];
  },
};

export default nextConfig;
