import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ORDERS_QUERY_ROOT } from "@/lib/api/query-keys";

import { useAcceptQuote, useRequestQuoteChanges } from "../mutations";

import { beSentQuote, quoteId } from "./fixtures";

import type { ReactNode } from "react";

// Accepting a supplementary quote (QT-…-BSn) applies it to the order and contract in the same BE
// transaction: the order page must read its order again at once, not after a minute.

const ORDER_ID = "5a1e4400-0000-4000-8000-000000000001";

const supplementQuote = {
  ...beSentQuote,
  quoteNumber: "QT-20261120-9001-BS1",
  status: "ACCEPTED",
  supplement: { kind: "SUPPLEMENT", amendsOrderId: ORDER_ID, lines: [], removals: [] },
};
const standardQuote = { ...beSentQuote, status: "ACCEPTED" };

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const invalidate = vi.spyOn(client, "invalidateQueries");
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { client, invalidate, wrapper };
}

const invalidatedOrders = (invalidate: ReturnType<typeof setup>["invalidate"]) =>
  invalidate.mock.calls.some(([filters]) => filters?.queryKey === ORDERS_QUERY_ROOT);

afterEach(() => vi.restoreAllMocks());

describe("accepting a quote refreshes the order only for a supplement", () => {
  it("re-reads every order query after a supplement is accepted", async () => {
    vi.spyOn(api, "post").mockResolvedValue({ data: supplementQuote });
    const { invalidate, wrapper } = setup();
    const { result } = renderHook(() => useAcceptQuote(), { wrapper });

    await act(() => result.current.mutateAsync({ quoteId, version: 3 }));

    expect(invalidatedOrders(invalidate)).toBe(true);
  });

  it("leaves the orders alone after a standard quote is accepted", async () => {
    vi.spyOn(api, "post").mockResolvedValue({ data: standardQuote });
    const { invalidate, wrapper } = setup();
    const { result } = renderHook(() => useAcceptQuote(), { wrapper });

    await act(() => result.current.mutateAsync({ quoteId, version: 3 }));

    expect(invalidatedOrders(invalidate)).toBe(false);
  });

  it("leaves the orders alone when changes to a supplement are asked", async () => {
    vi.spyOn(api, "post").mockResolvedValue({
      data: { ...supplementQuote, status: "CHANGES_REQUESTED" },
    });
    const { invalidate, wrapper } = setup();
    const { result } = renderHook(() => useRequestQuoteChanges(), { wrapper });

    await act(() =>
      result.current.mutateAsync({ quoteId, version: 3, feedback: "Giảm số thùng nắp" }),
    );

    expect(invalidatedOrders(invalidate)).toBe(false);
  });
});
