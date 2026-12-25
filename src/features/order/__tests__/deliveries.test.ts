import { describe, expect, it } from "vitest";

import { deliveriesOf, goodsOfDelivery } from "../deliveries";
import {
  BAG,
  beTrips,
  cardOf,
  CUP,
  failureOf,
  FIRST,
  orderOf,
  SECOND,
  tripsOf,
} from "./delivery-fixtures";

const shipment = (over: Record<string, unknown>) => ({ status: "HANDED_OVER", ...over });

describe("deliveriesOf: what the BE tells in four places, as the deliveries it was", () => {
  it("ties truck, failure and missing cartons to the shipment they speak of, the newest first", () => {
    const [second, first, ...rest] = deliveriesOf(orderOf(), tripsOf(), [cardOf()]);
    expect(rest).toEqual([]);
    expect(second).toMatchObject({
      index: 2,
      code: SECOND,
      status: "DELIVERY_FAILED",
      reason: "CUSTOMER_ABSENT",
      leftAt: "2026-12-24T01:20:00Z",
      arrivedAt: "2026-12-24T02:35:00Z",
      vehicle: { vehiclePlate: "51D-127.90" },
      failures: [{ state: "OPEN" }],
      shortfalls: [],
    });
    expect(first).toMatchObject({
      index: 1,
      code: FIRST,
      vehicle: { vehiclePlate: "51C-482.16" },
      missing: 3,
      failures: [],
      shortfalls: [{ cardId: "card-1" }],
    });
  });

  it("knows a delivery before any vehicle is read, by the order's own shipments", () => {
    const [second, first] = deliveriesOf(orderOf());
    expect(second).toMatchObject({ code: SECOND, vehicle: null, leftAt: "2026-12-24T01:15:00Z" });
    expect(first).toMatchObject({ code: FIRST, endedAt: "2026-12-21T03:20:00Z", missing: 0 });
  });

  it("gives a shipment taken out twice the truck of its last trip", () => {
    const again = {
      loadCode: "CX-20261226-01",
      vehiclePlate: "51C-900.01",
      milestones: [{ milestone: "DEPARTED", at: "2026-12-26T01:00:00Z" }],
      shipments: [{ shipmentCode: SECOND, status: "HANDED_OVER" }],
    };
    const [newest] = deliveriesOf(orderOf(), tripsOf([...beTrips, again]));
    expect(newest).toMatchObject({ code: SECOND, vehicle: { loadCode: "CX-20261226-01" } });
  });

  it("does not count a truck twice when the BE made one shipment up from the order's milestones", () => {
    const made = orderOf({
      shipments: [shipment({ handedOverAt: "2026-12-21T01:00:00Z" })],
      deliveryFailures: [],
    });
    const deliveries = deliveriesOf(made, tripsOf(beTrips.slice(0, 1)));
    expect(deliveries).toHaveLength(1);
    expect(deliveries[0]).toMatchObject({ code: FIRST, vehicle: { vehiclePlate: "51C-482.16" } });
  });

  it("puts an old truck that names no load with the delivery nothing else is known of", () => {
    const old = { loadCode: "LD-1", carrierName: "Vận tải Minh Phát", waybillNo: "MP-99" };
    const [only, ...rest] = deliveriesOf(
      orderOf({ shipments: [shipment({ shipmentCode: FIRST })], deliveryFailures: [] }),
      tripsOf([old]),
    );
    expect(rest).toEqual([]);
    expect(only).toMatchObject({ code: FIRST, vehicle: { carrierName: "Vận tải Minh Phát" } });
    // With no shipment to its name it still tells of a delivery: goods left on it.
    expect(
      deliveriesOf(orderOf({ shipments: [], deliveryFailures: [] }), tripsOf([old])),
    ).toHaveLength(1);
  });

  it("reads an order whose shipments nobody lists from its timeline", () => {
    const step = (status: string, statusGroup: string, occurredAt: string) => ({
      status,
      statusGroup,
      occurredAt,
    });
    const left = step("SHIPPED", "SHIPPING", "2026-12-21T01:00:00Z");
    const came = step("DELIVERED", "DELIVERED", "2026-12-21T04:00:00Z");
    const bare = { shipments: [], deliveryFailures: [] };
    expect(
      deliveriesOf(orderOf({ ...bare, deliveryState: "IN_TRANSIT", timeline: [left] })),
    ).toMatchObject([{ status: "HANDED_OVER", leftAt: left.occurredAt, endedAt: null }]);
    expect(
      deliveriesOf(orderOf({ ...bare, deliveryState: "DELIVERED", timeline: [left, came] })),
    ).toMatchObject([{ status: "DELIVERED", leftAt: left.occurredAt, endedAt: came.occurredAt }]);
  });

  it("has none while nothing has left", () => {
    const waiting = orderOf({
      shipments: [],
      deliveryFailures: [],
      deliveryState: "NOT_SHIPPED",
      timeline: [],
    });
    expect(deliveriesOf(waiting)).toEqual([]);
  });

  it("leaves out a card another one took the place of", () => {
    const cards = [cardOf({ status: "SUPERSEDED" }), cardOf({ cardId: "card-2" })];
    const first = deliveriesOf(orderOf(), tripsOf(), cards).at(-1);
    expect(first?.shortfalls.map(({ cardId }) => cardId)).toEqual(["card-2"]);
  });

  it("gives what names no shipment to the delivery that ended that way, else lets it stand alone", () => {
    const nameless = failureOf({ shipmentCode: null });
    const [second] = deliveriesOf(orderOf({ deliveryFailures: [nameless] }));
    expect(second).toMatchObject({ code: SECOND, failures: [{ state: "OPEN" }] });

    const alone = deliveriesOf(
      orderOf({ shipments: [], deliveryState: "NOT_SHIPPED", deliveryFailures: [nameless] }),
    );
    expect(alone).toMatchObject([{ status: "DELIVERY_FAILED", failures: [{ state: "OPEN" }] }]);
  });
});

describe("goodsOfDelivery: what was on it, by the names the customer knows", () => {
  const order = orderOf();

  it("counts the cartons of each good that left with it", () => {
    const [second] = deliveriesOf(order, tripsOf());
    expect(goodsOfDelivery(second!, order.lines)).toMatchObject([
      { key: CUP, name: "Ly cà phê Nhà Mình", cartons: 20, pieces: 20_000, short: null },
      { key: BAG, name: "Túi kraft (Cỡ vừa)", cartons: 20, pieces: 5000, short: null },
    ]);
  });

  it("says of a good that came short what was taken, what is missing and why", () => {
    const first = deliveriesOf(order, tripsOf(), [cardOf()]).at(-1);
    expect(goodsOfDelivery(first!, order.lines)).toMatchObject([
      {
        name: "Ly cà phê Nhà Mình",
        cartons: 40,
        short: { received: 37, missing: 3, reason: "hư hỏng, thất lạc" },
      },
    ]);
  });

  it("does not invent cartons out of loose pieces, nor a name for goods nobody named", () => {
    const nameless = orderOf({
      lines: [{ ...order.lines[0], designName: null, productName: null, variantName: null }],
      shipments: [
        shipment({
          shipmentCode: FIRST,
          lines: [{ orderLineId: CUP, sku: "CUP-12", quantity: 1500, returnableQuantity: 0 }],
        }),
      ],
      deliveryFailures: [],
    });
    const [only] = deliveriesOf(nameless);
    expect(goodsOfDelivery(only!, nameless.lines)).toMatchObject([
      { name: "TEE-CLASSIC-WHT-M", cartons: null, pieces: 1500 },
    ]);
  });
});
