/**
 * Mock of the customer's plate keep day (BE CustomerPlateKeepController, GET
 * /customer-skus/me/{sku}/plate-keep): a fixed answer per SKU so every kind can be seen - no day (204),
 * kept until a day ahead, or kept until a day already past. A day only, never a cost.
 */

import type { AxiosRequestConfig } from "axios";

import { registerMockRoute } from "./mock-adapter";

const DAY = 86_400_000;

/** Which of the three answers a SKU gets: the same each time for the same SKU. */
function kindOf(sku: string): 0 | 1 | 2 {
  let hash = 0;
  for (const char of sku.toUpperCase()) hash = (hash * 31 + char.charCodeAt(0)) % 9973;
  return (hash % 3) as 0 | 1 | 2;
}

export function mockPlateKeep(sku: string, now: number = Date.now()) {
  const kind = kindOf(sku);
  if (kind === 0) return { status: 204, data: "", headers: {} };
  const keepUntil = new Date(now + (kind === 1 ? 180 : -10) * DAY).toISOString().slice(0, 10);
  return {
    status: 200,
    data: { success: true, data: { sku: sku.toUpperCase(), keepUntil } },
    headers: {},
  };
}

export function registerCustomerSkuMockRoutes(): void {
  registerMockRoute("GET", "/customer-skus/me/:sku/plate-keep", (config: AxiosRequestConfig) => {
    const params = (config as AxiosRequestConfig & { _mockParams?: Record<string, string> })
      ._mockParams;
    return mockPlateKeep(decodeURIComponent(params?.sku ?? ""));
  });
}
