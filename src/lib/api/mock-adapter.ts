/**
 * The mock behind the axios clients: answers a request from the mock route table — simulating
 * server-side pagination, filtering, sorting, latency, and an occasional random 500
 * (`MOCK_RANDOM_ERROR`).
 *
 * Which requests come here is `mock-mode.ts`'s to say: all of them, or those of the design API only
 * (spec 2026-11-09 §5), with latency but never a random 500. **App code turns a mock on through that
 * file and never imports this one:** it is a chunk of its own, loaded once a mode is on, and a static
 * import would hand mock-data.ts to every visitor of every page. Its two activations are passed on
 * here for the tests, which want the mock itself as well.
 *
 * The design mock (`mock-design.ts`, which loads the design engine) is set up once per page by
 * `designMockReady`, on the first design request, so no other request waits for it.
 *
 * **Only this file may import mock-data.ts** — enforced by CI grep.
 */

import * as MOCK_DATA from "@/lib/mock-data";

import {
  AxiosError,
  type AxiosAdapter,
  type AxiosRequestConfig,
  type InternalAxiosRequestConfig,
} from "axios";
import { designRoutePath, isDesignMockPath } from "./design-mock-path";
import { resetMockMode } from "./mock-mode";

export { isDesignMockPath } from "./design-mock-path";
export { activateDesignMockAdapter, activateMockAdapter } from "./mock-mode";

/* ── Types ───────────────────────────────────────────────────────────── */

interface MockResponse<T = unknown> {
  status: number;
  data: T;
  headers: Record<string, string>;
}

type RouteHandler = (config: AxiosRequestConfig) => Promise<MockResponse> | MockResponse;

export { MOCK_DATA };

/* ── Route registry ──────────────────────────────────────────────────── */

const routes = new Map<string, Map<string, RouteHandler>>();

export function registerMockRoute(method: string, pattern: string, handler: RouteHandler): void {
  const methodUpper = method.toUpperCase();
  if (!routes.has(methodUpper)) routes.set(methodUpper, new Map());
  routes.get(methodUpper)!.set(pattern, handler);
}

/* ── Helpers ─────────────────────────────────────────────────────────── */

/** Random delay between 200–500ms to simulate network latency. */
const delay = (ms?: number) =>
  new Promise<void>((r) => setTimeout(r, ms ?? 200 + Math.random() * 300));

/** Paginate an array server-style. */
export function paginate<T>(
  items: T[],
  page = 1,
  pageSize = 15,
): { items: T[]; total: number; page: number; pageSize: number } {
  const start = (page - 1) * pageSize;
  return {
    items: items.slice(start, start + pageSize),
    total: items.length,
    page,
    pageSize,
  };
}

/* ── Match URL to registered pattern ─────────────────────────────────── */

/** The path a URL is matched by: a design URL's own; any other with its query dropped. */
const routePath = (url: string) => designRoutePath(url) ?? url.replace(/\?.*$/, "");

function matchRoute(
  method: string,
  url: string,
): { handler: RouteHandler; params: Record<string, string> } | null {
  const methodRoutes = routes.get(method.toUpperCase());
  if (!methodRoutes) return null;

  const path = routePath(url);
  for (const [pattern, handler] of methodRoutes) {
    const regex = new RegExp("^" + pattern.replace(/:(\w+)/g, "(?<$1>[^/]+)") + "$");
    const match = path.match(regex);
    if (match) return { handler, params: match.groups ?? {} };
  }
  return null;
}

/* ── Settle ──────────────────────────────────────────────────────────── */

/**
 * Reject non-2xx like axios' built-in adapters do (custom adapters must settle themselves),
 * so the client's error interceptor turns mock error bodies into ApiError.
 */
function settle(config: AxiosRequestConfig, res: MockResponse): MockResponse {
  if (res.status >= 200 && res.status < 300) return res;
  const body = res.data as { message?: unknown } | null | undefined;
  const message =
    typeof body?.message === "string"
      ? body.message
      : `Request failed with status code ${res.status}`;
  const internal = config as InternalAxiosRequestConfig;
  throw new AxiosError(
    message,
    res.status >= 500 ? AxiosError.ERR_BAD_RESPONSE : AxiosError.ERR_BAD_REQUEST,
    internal,
    null,
    { status: res.status, statusText: "", data: res.data, headers: res.headers, config: internal },
  );
}

/* ── Adapter ─────────────────────────────────────────────────────────── */

/** The page's route table, registered once by `mockRoutesReady`. */
let routesReady: Promise<void> | undefined;

/**
 * Resolves once `registerAllMockRoutes()` has run, whoever asks first: the activation of the full
 * mock, or a request. `mockAdapter` awaits it, closing the race where a request fired before the
 * dynamic import of `./mock-routes` finished would find no routes registered yet and get a bogus
 * 404. Design requests wait for `designMockReady` instead: the route table of `./mock-routes` has no
 * design routes.
 */
export function mockRoutesReady(): Promise<void> {
  routesReady ??= import("./mock-routes").then(({ registerAllMockRoutes }) => {
    registerAllMockRoutes();
  });
  return routesReady;
}

/** The page's design mock, set up once by `designMockReady`. */
let designMock: Promise<void> | undefined;

/** Whether design routes are registered: the page's own, or those of a test's own store. */
const hasDesignRoutes = () =>
  [...routes.values()].some((byPattern) => [...byPattern.keys()].some(isDesignMockPath));

/**
 * Sets the design mock up once per page, on the first design request: loads `./mock-design` (and
 * with it the design engine), then registers its routes over a new store — unless design routes are
 * registered already, as a test does over a store of its own. A store that fails to start is logged
 * there, and its routes answer 503.
 */
function designMockReady(): Promise<void> {
  designMock ??= import("./mock-design").then(({ setUpDesignMock }) => {
    if (!hasDesignRoutes()) setUpDesignMock().catch(() => undefined);
  });
  return designMock;
}

type MockAdapterOptions = {
  /**
   * A 5% chance of a 500 `MOCK_RANDOM_ERROR` before the handler runs (resilience testing in the
   * full mock), on reads only: a query retries, a mutation does not, and a walk through the flows
   * read a random failure of "Gửi trả lời" as a broken screen (UX round 3, K1). Off for the
   * design-only mock: Module 12 ships on it.
   */
  randomErrors: boolean;
};

async function mockAdapter(
  config: AxiosRequestConfig,
  { randomErrors }: MockAdapterOptions = { randomErrors: true },
): Promise<MockResponse> {
  const url = config.url ?? "/";
  const method = (config.method ?? "GET").toUpperCase();

  // A design request waits for the design mock only, any other for the route table only.
  await (isDesignMockPath(url) ? designMockReady() : mockRoutesReady());

  const matched = matchRoute(method, url);
  if (!matched) {
    console.warn(`[mock-adapter] No handler for ${method} ${url}`);
    return settle(config, { status: 404, data: { message: "Not found" }, headers: {} });
  }

  // Simulate latency
  await delay();

  // 5% random server error for resilience testing, on reads only (see MockAdapterOptions)
  if (randomErrors && method === "GET" && Math.random() < 0.05) {
    return settle(config, {
      status: 500,
      data: {
        errorCode: "MOCK_RANDOM_ERROR",
        message: "Lỗi ngẫu nhiên từ mock server (5% chance)",
        correlationId: `mock-${Date.now()}`,
      },
      headers: {},
    });
  }

  // Inject URL params into config for handlers to use
  (config as AxiosRequestConfig & { _mockParams: Record<string, string> })._mockParams =
    matched.params;

  return settle(config, await matched.handler(config));
}

/** `mockAdapter` typed as axios types an adapter: what `mock-mode.ts` puts the clients' requests through. */
export function answerFromMock(
  config: AxiosRequestConfig,
  options?: MockAdapterOptions,
): ReturnType<AxiosAdapter> {
  return mockAdapter(config, options) as ReturnType<AxiosAdapter>;
}

/* ── Tests ───────────────────────────────────────────────────────────── */

/**
 * Test-only: forgets every activation — the modes, the registered routes, the adapters put in
 * place — as on a page that never activated a mock, so the next test activates from scratch.
 * Call it once the requests of the test have settled (a pending route set-up would land after it).
 */
export function __resetMockAdapterForTests(): void {
  resetMockMode();
  routesReady = undefined;
  designMock = undefined;
  routes.clear();
}
