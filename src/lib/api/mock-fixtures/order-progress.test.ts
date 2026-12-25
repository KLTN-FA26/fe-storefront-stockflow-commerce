import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { signIn, signOut } from "@/test/render";

import { api } from "../client";
import { activateMockAdapter } from "../mock-adapter";
import { MOCK_CUSTOMER_ID } from "../mock-customer-addresses";

import { mockOrderProgress } from "./order-progress";
import { seedMockOrders, type MockOrderStatus } from "./orders";

activateMockAdapter();

beforeEach(() => {
  signIn();
  // The mock fails one read in twenty by chance.
  vi.spyOn(Math, "random").mockReturnValue(0.5);
});
afterEach(() => {
  vi.restoreAllMocks();
  signOut();
});

const orderIn = (status: MockOrderStatus) =>
  seedMockOrders(MOCK_CUSTOMER_ID).find((order) => order.status === status)!;
const dayOf = (order: ReturnType<typeof orderIn>, status: MockOrderStatus) =>
  order.history.find((step) => step.status === status)?.occurredAt;

type Progress = ReturnType<typeof mockOrderProgress>;
const days = (progress: Progress) =>
  progress.batches[0]!.stages.map(({ state, at }) => [state, at] as const);

describe("how far a trial order is", () => {
  it("tells each stage by the day the order's own history has for it", () => {
    const order = orderIn("IN_PRODUCTION");
    expect(days(mockOrderProgress({ ...order, statusGroup: "IN_PRODUCTION" }))).toEqual([
      ["DONE", dayOf(order, "PENDING_PAYMENT")],
      ["DONE", dayOf(order, "CONFIRMED")],
      // The day it began, as the BE sends it: the day the payment was over.
      ["CURRENT", dayOf(order, "CONFIRMED")],
      ["TODO", undefined],
      ["TODO", undefined],
    ]);
  });

  it("answers the page with those days", async () => {
    const order = orderIn("DELIVERED");
    const { data } = await api.get<Progress>(`/fulfillment/orders/me/${order.orderId}/progress`);
    expect(days(data)).toEqual([
      ["DONE", dayOf(order, "PENDING_PAYMENT")],
      ["DONE", dayOf(order, "CONFIRMED")],
      ["DONE", dayOf(order, "SHIPPED")],
      ["DONE", dayOf(order, "DELIVERED")],
      ["DONE", dayOf(order, "DELIVERED")],
    ]);
  });
});
