/**
 * Mock routes for the BE B2B catalogue: /catalog/variants[/{slug}[/gallery|/alternatives]] (the storefront by
 * variant, kltn-docs 13 chốt lại 2026-12-02) and /catalog/products/{availability,prices} (a customer's own SKUs).
 * Responses use the real ApiResponse envelope; the mock adapter rejects error statuses so the client interceptor
 * turns them into ApiError. Routes with fixed words are registered before `/:slug` (first match wins).
 */

import type { AxiosRequestConfig } from "axios";

import { registerMockRoute } from "./mock-adapter";
import {
  createMockCatalog,
  seedMockCatalog,
  type MockCatalog,
  type MockResult,
} from "./mock-fixtures/catalog";

const respond = (result: MockResult) => ({
  status: result.status,
  data: result.data,
  headers: result.headers ?? {},
});

function pathParams(config: AxiosRequestConfig): Record<string, string> {
  return (
    (config as AxiosRequestConfig & { _mockParams?: Record<string, string> })._mockParams ?? {}
  );
}

function queryParams(config: AxiosRequestConfig): Record<string, unknown> {
  const raw: unknown = config.params;
  return raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
}

export function registerCatalogMockRoutes(
  catalog: MockCatalog = createMockCatalog(seedMockCatalog()),
): void {
  registerMockRoute("GET", "/catalog/products/availability", (config) =>
    respond(catalog.availability(queryParams(config).sku)),
  );
  // The storefront by variant (kltn-docs 13 chốt lại 2026-12-02).
  registerMockRoute("GET", "/catalog/variants", (config) =>
    respond(catalog.variantList(queryParams(config))),
  );
  registerMockRoute("GET", "/catalog/variants/:slug/gallery", (config) =>
    respond(catalog.variantGallery(decodeURIComponent(pathParams(config).slug ?? ""))),
  );
  registerMockRoute("GET", "/catalog/variants/:slug/alternatives", (config) =>
    respond(catalog.alternatives(decodeURIComponent(pathParams(config).slug ?? ""))),
  );
  registerMockRoute("GET", "/catalog/variants/:slug", (config) =>
    respond(catalog.variantDetail(decodeURIComponent(pathParams(config).slug ?? ""))),
  );
}
