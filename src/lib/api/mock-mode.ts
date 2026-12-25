/**
 * The switch that puts the axios clients on the mock, in one of two modes chosen by `AppProviders`
 * (no env var is read here, see `src/lib/config.ts`):
 *
 *  - `activateMockAdapter()`, when `USE_MOCK=true`: every request is answered by the mock.
 *  - `activateDesignMockAdapter()`, otherwise with `DESIGN_USE_MOCK` on: only the design API is;
 *    every other request keeps the adapter that was in place and reaches the BE.
 *
 * Every page of every build carries this file, so it imports neither of the heavy ends. The mock
 * (`mock-adapter.ts`: mock-data.ts, the route table, the design engine) is a chunk of its own, asked
 * for only once a mode is on: the visitor of a normal build never downloads it. The clients come to
 * the switch themselves (`followMockMode`), so that a page which calls no API needs no axios.
 *
 * Switching is synchronous all the same: the adapter put in place waits for the chunk, so a request
 * fired while it loads is answered by the mock too, and never slips through to the BE.
 */

import type { AxiosAdapter, AxiosInstance } from "axios";

import { setDesignMockMode } from "./design-mock-flag";
import { isDesignMockPath } from "./design-mock-path";

type MockMode = "full" | "design";

interface Follower {
  client: Pick<AxiosInstance, "defaults">;
  realAdapter: (() => AxiosAdapter) | undefined;
  /** What the client was made with: what a reset puts back. */
  adapterBefore: AxiosInstance["defaults"]["adapter"];
}

const followers: Follower[] = [];
/** The modes that are on, in the order they came: a client made later takes them in that order. */
const active: MockMode[] = [];

const loadMock = () => import("./mock-adapter");

const servedByMock: AxiosAdapter = async (config) => (await loadMock()).answerFromMock(config);

/** Module 12 ships on the design-only mock (ruling R17): the mock's latency, never its random 500. */
const servedByDesignMock: AxiosAdapter = async (config) =>
  (await loadMock()).answerFromMock(config, { randomErrors: false });

function takeOver({ client, realAdapter }: Follower, mode: MockMode): void {
  if (mode === "full") {
    client.defaults.adapter = servedByMock;
  } else if (realAdapter) {
    const real = realAdapter();
    client.defaults.adapter = (config) =>
      isDesignMockPath(config.url) ? servedByDesignMock(config) : real(config);
  }
}

/**
 * Puts a client under the mock modes: at once when one is on already (the client's file may load
 * after the page's first render), otherwise when it is turned on.
 *
 * `realAdapter` says how the client reaches the BE when a mode comes on: what the design-only mock
 * hands every other call to. A client that never carries a design call leaves it out, and that mode
 * then leaves the client alone.
 */
export function followMockMode(client: AxiosInstance, realAdapter?: () => AxiosAdapter): void {
  const follower: Follower = {
    client,
    realAdapter,
    adapterBefore: client.defaults.adapter,
  };
  followers.push(follower);
  for (const mode of active) takeOver(follower, mode);
}

/** Turns a mode on; false when it was on already (React StrictMode runs the provider's initializer twice). */
function activate(mode: MockMode): boolean {
  if (active.includes(mode)) return false;
  active.push(mode);
  setDesignMockMode(true);
  for (const follower of followers) takeOver(follower, mode);
  return true;
}

/** Serves every request from the mock. Calling it again is a no-op: one route table per page. */
export function activateMockAdapter(): void {
  if (!activate("full")) return;
  // Every page of a mock build asks for something as it mounts: the mock starts loading now, not
  // then. A chunk that does not arrive is reported by the requests that wait for it.
  loadMock()
    .then(({ mockRoutesReady }) => mockRoutesReady())
    .catch(() => undefined);
  console.info("[mock-adapter] Activated — all API calls will be served from mock-data.ts");
}

/**
 * Serves only the design API from the mock; every other request keeps the adapter that was in
 * place. The mock loads on the first design request: a page that makes none has no use for the
 * design engine. Calling it again is a no-op.
 */
export function activateDesignMockAdapter(): void {
  if (!activate("design")) return;
  console.info("[mock-adapter] Activated for the design API only — other calls reach the BE");
}

/** Test-only, through `__resetMockAdapterForTests`: every client back on the adapter it was made with. */
export function resetMockMode(): void {
  active.length = 0;
  setDesignMockMode(false);
  for (const { client, adapterBefore } of followers) {
    if (adapterBefore) client.defaults.adapter = adapterBefore;
    else delete client.defaults.adapter;
  }
}
