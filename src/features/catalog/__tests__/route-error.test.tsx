import {
  QueryClient,
  QueryClientProvider,
  QueryErrorResetBoundary,
  useQueryErrorResetBoundary,
} from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { CatalogRouteError } from "../components/route-error";

describe("CatalogRouteError", () => {
  it("clears the failed queries before re-rendering the route", async () => {
    const retry = vi.fn();
    let boundary: ReturnType<typeof useQueryErrorResetBoundary> | undefined;
    function Probe() {
      boundary = useQueryErrorResetBoundary();
      return null;
    }
    render(
      <QueryClientProvider client={new QueryClient()}>
        <QueryErrorResetBoundary>
          <CatalogRouteError
            title="Tìm sản phẩm"
            heading="Chưa tải được kết quả tìm kiếm"
            error={new Error("boom")}
            retry={retry}
          />
          <Probe />
        </QueryErrorResetBoundary>
      </QueryClientProvider>,
    );

    expect(screen.getByRole("heading", { level: 1, name: "Tìm sản phẩm" })).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Chưa tải được kết quả tìm kiếm");
    expect(boundary?.isReset()).toBe(false);
    await userEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(boundary?.isReset()).toBe(true);
    expect(retry).toHaveBeenCalledOnce();
  });
});
