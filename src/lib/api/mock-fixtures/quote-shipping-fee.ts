// The mock of BE QuoteResponse.ShippingFeeDetail (pricing plan 2026-12-03 §2) and of a carton surcharge
// (§4): their shapes, and the demo figures the CHANGES_REQUESTED quote of the seed carries.

/** One delivery batch priced by distance: subtotal = dropFee + volumeFee + extraKmFee, then the minimum. */
export interface MockShippingFeeBatch {
  batchNo: number;
  volumeM3: number;
  dropFee: number;
  volumeFee: number;
  extraKmFee: number;
  subtotal: number;
  minimumApplied: boolean;
  fee: number;
  /** Item 11: the lines' surcharges × their cartons in the batch; absent when the fee was typed. */
  chargedFee?: number;
}

export interface MockShippingFeeDetail {
  revision: number;
  sent: boolean;
  policyId: string;
  policyVersionNo: number;
  status:
    | "ROAD"
    | "BAND_BY_HAND"
    | "NO_ORIGIN"
    | "NO_DESTINATION"
    | "UNAVAILABLE"
    | "NOTHING_ESTIMABLE"
    | "INCOMPLETE";
  km?: number;
  bandCode?: string;
  bandChosenByHand: boolean;
  batches: MockShippingFeeBatch[];
  distanceFee?: number;
  shippingFee?: number;
  computedAt: string;
  /** INCOMPLETE: the SKUs whose carton cannot be measured (item 5). */
  unmeasuredSkus?: string[];
  /** shippingFee - distanceFee (item 11); absent when nothing was priced. */
  roundingDifference?: number;
}

/**
 * 50 cartons to Hà Nội in two deliveries, priced on the BE's seeded policy (V20270302000300, the one the
 * back office shows): 32,5 km falls in band C (from 20 km: 80.000 đ a drop, 180.000 đ a m³, 4.000 đ a km past
 * 20 km), minimum 50.000 đ a trip, which neither trip reaches (UX round 3, K10: 500.000 đ disagreed with it).
 */
export const MOCK_ROAD_SHIPPING_BATCHES: MockShippingFeeBatch[] = [
  {
    batchNo: 1,
    volumeM3: 1.8,
    dropFee: 80_000,
    volumeFee: 324_000,
    extraKmFee: 50_000,
    subtotal: 454_000,
    minimumApplied: false,
    fee: 454_000,
  },
  {
    batchNo: 2,
    volumeM3: 0.6,
    dropFee: 80_000,
    volumeFee: 108_000,
    extraKmFee: 50_000,
    subtotal: 238_000,
    minimumApplied: false,
    fee: 238_000,
  },
];

export const MOCK_ROAD_SHIPPING_FEE = 692_000;

/** The detail kept when revision `revision` was sent, priced by road. */
export function mockRoadShippingDetail(
  revision: number,
  computedAt: string,
): MockShippingFeeDetail {
  return {
    revision,
    sent: true,
    policyId: "5a1e5f00-0000-4000-8000-000000000001",
    policyVersionNo: 3,
    status: "ROAD",
    km: 32.5,
    bandCode: "C",
    bandChosenByHand: false,
    batches: MOCK_ROAD_SHIPPING_BATCHES,
    distanceFee: MOCK_ROAD_SHIPPING_FEE,
    shippingFee: MOCK_ROAD_SHIPPING_FEE,
    computedAt,
    unmeasuredSkus: [],
    roundingDifference: 0,
  };
}

/**
 * The same offer when every line carries its shipping surcharge (item 11): each batch says what it
 * charges, and the surcharges rounded up per carton charge a little more than the policy's sum.
 */
export function mockChargedShippingDetail(
  revision: number,
  computedAt: string,
): MockShippingFeeDetail {
  const charged = [454_300, 238_100];
  const batches = MOCK_ROAD_SHIPPING_BATCHES.map((batch, index) => ({
    ...batch,
    chargedFee: charged[index] ?? batch.fee,
  }));
  const shippingFee = batches.reduce((sum, batch) => sum + (batch.chargedFee ?? 0), 0);
  return {
    ...mockRoadShippingDetail(revision, computedAt),
    batches,
    shippingFee,
    roundingDifference: shippingFee - MOCK_ROAD_SHIPPING_FEE,
  };
}

/** A detail not priced because a carton has no size yet (item 5): no figure, the SKUs named. */
export function mockIncompleteShippingDetail(
  revision: number,
  computedAt: string,
  unmeasuredSkus: string[],
): MockShippingFeeDetail {
  return {
    revision,
    sent: true,
    policyId: "5a1e5f00-0000-4000-8000-000000000001",
    policyVersionNo: 3,
    status: "INCOMPLETE",
    bandChosenByHand: false,
    batches: [],
    computedAt,
    unmeasuredSkus,
  };
}

/** The demo carton surcharge: per carton, and the reason the customer reads. */
export const MOCK_CARTON_SURCHARGE = {
  perCarton: 3_000,
  reason: "Đóng thùng riêng theo yêu cầu",
} as const;
