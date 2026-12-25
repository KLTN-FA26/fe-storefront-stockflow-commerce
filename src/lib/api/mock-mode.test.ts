import { afterEach, beforeEach, expect, it, vi } from "vitest";

import type { InternalAxiosRequestConfig } from "axios";

import type * as MockAdapter from "./mock-adapter";
import type * as MockDesign from "./mock-design";

/** What of the mock the page has loaded so far. */
const loaded = new Set<string>();

/**
 * The switch as a page that has just opened has it. The clients are imported by the test, before or
 * after it turns a mode on, the way a page's files may come in either order.
 */
async function openPage() {
  vi.resetModules();
  vi.doMock("./mock-adapter", async (importOriginal) => {
    loaded.add("mock-adapter");
    return importOriginal<typeof MockAdapter>();
  });
  vi.doMock("@/lib/mock-data", async (importOriginal) => {
    loaded.add("mock-data");
    return importOriginal<object>();
  });
  vi.doMock("./mock-design", async (importOriginal) => {
    loaded.add("mock-design");
    return importOriginal<typeof MockDesign>();
  });
  loaded.clear();
  return import("./mock-mode");
}

/** An adapter standing for the BE: answers `{ real: true }` to everything. */
const backend = () =>
  vi.fn((config: InternalAxiosRequestConfig) =>
    Promise.resolve({ status: 200, statusText: "OK", data: { real: true }, headers: {}, config }),
  );

beforeEach(() => {
  vi.spyOn(console, "info").mockImplementation(() => {});
  // jsdom has no IndexedDB: the design mock says once that it keeps its data in memory.
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(Math, "random").mockReturnValue(0.5); // no simulated 5% error
});

afterEach(() => {
  vi.restoreAllMocks();
});

it("a page with no mock on never loads one: its calls reach the BE", async () => {
  await openPage();
  const { api } = await import("./client");
  const { storageClient } = await import("./storage-client");
  const real = backend();
  api.defaults.adapter = real;
  storageClient.defaults.adapter = real;

  expect((await api.get("/customers/me")).data).toEqual({ real: true });
  expect((await api.get("/designs")).data).toEqual({ real: true });
  await storageClient.put("https://store.example/upload");

  expect(real).toHaveBeenCalledTimes(3);
  expect([...loaded]).toEqual([]);
});

it("the full mock takes both clients over in the same tick; a request fired before it has loaded waits for it", async () => {
  const { activateMockAdapter } = await openPage();
  const { api } = await import("./client");
  const { storageClient } = await import("./storage-client");
  const { isDesignMockMode } = await import("./design-mock-flag");
  const real = backend();
  api.defaults.adapter = real;
  storageClient.defaults.adapter = real;

  activateMockAdapter();
  expect(isDesignMockMode()).toBe(true);
  expect([...loaded]).toEqual([]);
  const answers = Promise.all([
    api.get("/customers/me"),
    storageClient.put("https://store.example/no-such-upload").catch((error: unknown) => error),
  ]);

  const [customer, upload] = await answers;
  expect(customer.status).toBe(200);
  expect(upload).toMatchObject({ response: { status: 404 } }); // the mock's own answer to a path it lacks
  expect(real).not.toHaveBeenCalled();
  expect(loaded).toContain("mock-adapter");
  // The design engine comes with the first design request, not with the mock.
  expect(loaded).not.toContain("mock-design");
});

it("a client whose file loads after the mock was turned on starts on the mock", async () => {
  const { activateMockAdapter } = await openPage();
  activateMockAdapter();

  const { api } = await import("./client");

  expect((await api.get("/customers/me")).status).toBe(200);
});

it("with only the design API mocked, other calls reach the BE without the mock being loaded at all", async () => {
  const { activateDesignMockAdapter } = await openPage();
  const { api } = await import("./client");
  const { storageClient } = await import("./storage-client");
  const real = backend();
  api.defaults.adapter = real;
  storageClient.defaults.adapter = real;

  activateDesignMockAdapter();
  expect((await api.get("/orders/me")).data).toEqual({ real: true });
  await storageClient.put("https://store.example/upload");
  expect(real).toHaveBeenCalledTimes(2);
  expect([...loaded]).toEqual([]);

  const drafts = await api.get("/designs", { params: { status: "DRAFT", size: 1 } });
  expect(drafts.data).toMatchObject({ totalElements: 5 });
  expect(real).toHaveBeenCalledTimes(2);
  expect(loaded).toContain("mock-design");
});
