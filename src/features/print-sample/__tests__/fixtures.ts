/** BE CustomerProductionSampleController shapes (D137) for the print-sample screen tests. */
export const ROUND_ID = "5a3e0002-0000-4000-8000-000000000002";
export const OLD_ROUND_ID = "5a3e0001-0000-4000-8000-000000000001";
export const ORDER_ID = "0b7d3c1e-0000-4000-8000-000000000001";
export const ORDER_NUMBER = "SO-20261120-000012";
export const CUP = "5a3e1001-0000-4000-8000-000000000001";
export const LID = "5a3e1002-0000-4000-8000-000000000002";

export const media = (id: string, line: string | null, fileName: string, video = false) => ({
  id,
  fileName,
  contentType: video ? "video/mp4" : "image/jpeg",
  sizeBytes: 1000,
  video,
  uploadedAt: "2026-12-02T03:00:00Z",
  productionOrderLineId: line,
});

export const cupMedia = [
  media("m-1", CUP, "ly-mat-truoc.jpg"),
  media("m-2", CUP, "ly-mat-sau.jpg"),
  media("m-3", CUP, "ly-xoay.mp4", true),
];
const lidMedia = [media("m-4", LID, "nap-tren.jpg")];

export const waitingRound = (overrides: Record<string, unknown> = {}) => ({
  id: ROUND_ID,
  roundNo: 2,
  openedAt: "2026-12-02T03:00:00Z",
  physicalSampleSentOn: "2026-12-03",
  result: null,
  media: [...cupMedia, ...lidMedia, media("m-9", null, "chung.jpg")],
  status: "WAITING",
  pendingSkuCount: 2,
  skus: [
    {
      productionOrderLineId: CUP,
      sku: "KH-CUP-12OZ",
      name: "Ly giấy 12oz",
      answer: null,
      media: cupMedia,
    },
    {
      productionOrderLineId: LID,
      sku: "KH-LID-90",
      name: "Nắp ly 90mm",
      answer: null,
      media: lidMedia,
    },
  ],
  ...overrides,
});

export const oldRound = {
  id: OLD_ROUND_ID,
  roundNo: 1,
  openedAt: "2026-11-26T02:00:00Z",
  media: [],
  status: "REPRINT_REQUESTED",
  pendingSkuCount: 0,
  skus: [
    {
      productionOrderLineId: CUP,
      sku: "KH-CUP-12OZ",
      name: "Ly giấy 12oz",
      answer: "REPRINT_REQUESTED",
      note: "Màu nhạt",
      media: [],
    },
  ],
};

export const beSample = (round = waitingRound(), waiting: string | null = ROUND_ID) => ({
  productionOrderId: "5a3e9001-0000-4000-8000-000000000001",
  code: "PO-20261125-0001",
  salesOrderId: ORDER_ID,
  salesOrderNumber: ORDER_NUMBER,
  status: waiting ? "SAMPLE_PENDING" : "IN_PRODUCTION",
  lines: [],
  waitingRoundId: waiting,
  rounds: [oldRound, round],
});

export const bePage = (items: unknown[]) => ({
  items,
  page: 0,
  size: 10,
  totalElements: items.length,
  totalPages: 1,
  hasNext: false,
  hasPrevious: false,
});
