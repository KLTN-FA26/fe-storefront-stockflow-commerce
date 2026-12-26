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
  images: {
    // Between Next's own steps (1200 to 1920, 2048 to 3840) lie the windows people have: 1366 and 1440 wide would get a
    // picture made for 1920, 2560 one made for 3840. 480 serves what stands at a quarter of a wide window.
    deviceSizes: [640, 750, 828, 1080, 1200, 1440, 1920, 2048, 2560, 3840],
    imageSizes: [32, 48, 64, 96, 128, 256, 384, 480],
  },
  async redirects() {
    return STOREFRONT_REDIRECTS;
  },
  async headers() {
    // These files' names carry no hash and any of them may be replaced: kept for a day, then shown while a new one is
    // fetched. Without this Next has the browser ask for every one of them again at each visit.
    const kept = [
      { key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" },
    ];
    return [
      "/landing/:path*",
      "/print/:path*",
      "/hand-preview/:path*",
      "/logo.webp",
      "/logo-192.png",
    ].map((source) => ({
      source,
      headers: kept,
    }));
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
