import { screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { beOrderInstallments } from "@/lib/installments/__tests__/fixtures";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { OrderCompletionHint } from "../components/order-completion-hint";
import { orderDtoSchema } from "../schemas";
import { beOrder } from "./fixtures";

const delivered = (over: Record<string, unknown> = {}) =>
  orderDtoSchema.parse({
    ...beOrder,
    status: "DELIVERED",
    statusGroup: "DELIVERED",
    timeline: [
      ...beOrder.timeline,
      { status: "DELIVERED", statusGroup: "DELIVERED", occurredAt: "2026-11-01T10:00:00Z" },
    ],
    ...over,
  });

beforeEach(() => signIn());
afterEach(() => {
  vi.restoreAllMocks();
  signOut();
});

describe("OrderCompletionHint (kltn-docs 17 §4.6 bước 21)", () => {
  it("states the installments still owing; the days for a return stand at each delivery", async () => {
    vi.spyOn(api, "get").mockResolvedValue({ data: beOrderInstallments() });
    renderWithProviders(<OrderCompletionHint order={delivered()} />);
    expect(await screen.findByText(/Còn 1 đợt thanh toán chưa trả đủ/)).toBeInTheDocument();
    expect(screen.queryByText(/trả hàng/)).not.toBeInTheDocument();
  });

  it("says nothing for an order not delivered, or already completed", () => {
    const get = vi.spyOn(api, "get");
    const { container } = renderWithProviders(
      <OrderCompletionHint order={delivered({ status: "COMPLETED", statusGroup: "DELIVERED" })} />,
    );
    expect(container).toBeEmptyDOMElement();
    expect(get).not.toHaveBeenCalled();
  });
});
