import { StrictMode, useEffect, useState } from "react";

import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import type { InternalAxiosRequestConfig } from "axios";
import type { MockInstance } from "vitest";

import { api } from "@/lib/api/client";
import { __resetMockAdapterForTests } from "@/lib/api/mock-adapter";

import { AppProviders, useIsDesignMock, useIsMock } from "./app-providers";

/** What stands for the BE: answers 218 to everything, a status the mock never gives. */
const backend = vi.fn((config: InternalAxiosRequestConfig) =>
  Promise.resolve({ status: 218, statusText: "OK", data: null, headers: {}, config }),
);
const originalAdapter = api.defaults.adapter;
let info: MockInstance<typeof console.info>;

/** A screen that asks for something the moment it mounts: its effect runs before the providers' own. */
function AsksOnMount({ url }: { url: string }) {
  const [status, setStatus] = useState<number>();
  const isMock = useIsMock();
  const isDesignMock = useIsDesignMock();
  const mode = isMock ? "full" : isDesignMock ? "design" : "off";
  useEffect(() => {
    api.get(url, { params: { size: 1 } }).then(
      (response) => setStatus(response.status),
      () => {},
    );
  }, [url]);
  return (
    <p>
      {url}: {status ?? "…"} (mock {mode})
    </p>
  );
}

beforeEach(() => {
  api.defaults.adapter = backend;
  backend.mockClear();
  info = vi.spyOn(console, "info").mockImplementation(() => {});
  // jsdom has no IndexedDB: the design mock says once that it keeps its data in memory.
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(Math, "random").mockReturnValue(0.5); // no simulated 5% error
});

afterEach(() => {
  __resetMockAdapterForTests();
  if (originalAdapter) api.defaults.adapter = originalAdapter;
  vi.restoreAllMocks();
});

it("without a mock, a screen's first request goes to the BE", async () => {
  render(
    <AppProviders isMock={false}>
      <AsksOnMount url="/customers/me" />
    </AppProviders>,
  );
  expect(await screen.findByText("/customers/me: 218 (mock off)")).toBeInTheDocument();
  expect(api.defaults.adapter).toBe(backend);
  expect(info).not.toHaveBeenCalled();
});

it("with USE_MOCK, a request fired as the first screen mounts is already the mock's", async () => {
  render(
    <StrictMode>
      <AppProviders isMock>
        <AsksOnMount url="/customers/me" />
      </AppProviders>
    </StrictMode>,
  );
  expect(await screen.findByText("/customers/me: 200 (mock full)")).toBeInTheDocument();
  expect(backend).not.toHaveBeenCalled();
  expect(info).toHaveBeenCalledTimes(1); // StrictMode runs the initializer twice, the switch turns once
});

it("with DESIGN_USE_MOCK, only the design API is the mock's", async () => {
  render(
    <AppProviders isMock={false} isDesignMock>
      <AsksOnMount url="/customers/me" />
      <AsksOnMount url="/designs" />
    </AppProviders>,
  );
  expect(await screen.findByText("/customers/me: 218 (mock design)")).toBeInTheDocument();
  expect(await screen.findByText("/designs: 200 (mock design)")).toBeInTheDocument();
  expect(backend.mock.calls.map(([config]) => config.url)).toEqual(["/customers/me"]);
});

it("without a mock, the providers every page starts with bring none of it along", async () => {
  vi.resetModules();
  const loaded = vi.fn();
  vi.doMock("@/lib/api/mock-adapter", () => {
    loaded();
    return {};
  });
  const page = await import("./app-providers");
  render(<page.AppProviders isMock={false}>Trang chủ</page.AppProviders>);

  expect(screen.getByText("Trang chủ")).toBeInTheDocument();
  expect(loaded).not.toHaveBeenCalled();
  vi.doUnmock("@/lib/api/mock-adapter");
});
