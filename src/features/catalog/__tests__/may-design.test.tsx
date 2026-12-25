import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";

import { useMayDesign } from "../queries";
import { catalogBackend } from "./backend";

import type { ReactNode } from "react";

afterEach(() => vi.restoreAllMocks());

function Providers({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>;
}
const answers = (enabled = true) => {
  const { result } = renderHook(() => useMayDesign(enabled), { wrapper: Providers });
  return () => ["cup", "lid"].map((slug) => result.current(slug));
};

describe("useMayDesign", () => {
  it("does not know before the list of designable goods is read, then says yes or no", async () => {
    catalogBackend({ designable: ["cup"] });
    const read = answers();
    expect(read()).toEqual([undefined, undefined]);
    await waitFor(() => expect(read()).toEqual([true, false]));
  });

  it("says yes to all when the list is longer than what was read: the design tool says no by itself", async () => {
    catalogBackend({ designable: ["cup"], moreDesignable: true });
    const read = answers();
    await waitFor(() => expect(read()).toEqual([true, true]));
  });

  it("says yes to all when the list cannot be read", async () => {
    vi.spyOn(api, "get").mockRejectedValue(new ApiError(403, "FORBIDDEN", "no"));
    const read = answers();
    await waitFor(() => expect(read()).toEqual([true, true]));
  });

  it("asks nothing for a visitor", () => {
    catalogBackend();
    expect(answers(false)()).toEqual([undefined, undefined]);
    expect(api.get).not.toHaveBeenCalled();
  });
});
