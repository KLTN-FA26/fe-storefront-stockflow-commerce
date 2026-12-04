/**
 * Seed of the customer's print samples (BE CustomerProductionSampleController, D137): production orders with their rounds,
 * each round's SKUs with their photos and answers. One production order waits on its second round (two SKUs, the first
 * round sent back for a reprint), one waits on a round sent before answers per SKU (general photos only), one is
 * approved and printing. Answers follow the BE: each SKU once, a reprint needs a note, the round closes when every SKU
 * is answered.
 */
import { seededMockOrderId } from "./orders";

export type Answer = "APPROVED" | "REPRINT_REQUESTED";

export interface MockSampleMedia {
  id: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  video: boolean;
  uploadedAt: string;
  productionOrderLineId: string | null;
}

export interface MockSampleSku {
  productionOrderLineId: string;
  sku: string;
  name: string;
  answer: Answer | null;
  note: string | null;
  answeredAt: string | null;
}

export interface MockSampleRound {
  id: string;
  roundNo: number;
  openedAt: string;
  physicalSampleSentOn: string | null;
  skus: MockSampleSku[];
  media: MockSampleMedia[];
}

export interface MockSample {
  productionOrderId: string;
  code: string;
  salesOrderId: string;
  status: string;
  rounds: MockSampleRound[];
}

const id = (prefix: string, n: number) => `${prefix}-0000-4000-8000-${String(n).padStart(12, "0")}`;
export const MOCK_SAMPLE_ROUND_IDS = {
  waiting: id("5a3e0002", 2),
  reprinted: id("5a3e0001", 1),
  legacy: id("5a3e0003", 3),
  approved: id("5a3e0004", 4),
} as const;
const LINE = {
  cup: id("5a3e1001", 1),
  lid: id("5a3e1002", 2),
  bag: id("5a3e1003", 3),
  box: id("5a3e1004", 4),
};

let mediaSeq = 0;
const photo = (line: string | null, fileName: string, video = false): MockSampleMedia => ({
  id: id("5a3e2000", ++mediaSeq),
  fileName,
  contentType: video ? "video/mp4" : "image/jpeg",
  sizeBytes: video ? 4_200_000 : 380_000,
  video,
  uploadedAt: "2026-12-02T03:00:00Z",
  productionOrderLineId: line,
});
const sku = (
  line: string,
  code: string,
  name: string,
  answer: Answer | null = null,
  note: string | null = null,
): MockSampleSku => ({
  productionOrderLineId: line,
  sku: code,
  name,
  answer,
  note,
  answeredAt: answer ? "2026-11-28T08:00:00Z" : null,
});

export function seedMockPrintSamples(): MockSample[] {
  mediaSeq = 0;
  return [
    {
      productionOrderId: id("5a3e9001", 1),
      code: "PO-20261125-0001",
      salesOrderId: seededMockOrderId(9),
      status: "SAMPLE_PENDING",
      rounds: [
        {
          id: MOCK_SAMPLE_ROUND_IDS.reprinted,
          roundNo: 1,
          openedAt: "2026-11-26T02:00:00Z",
          physicalSampleSentOn: null,
          skus: [
            sku(
              LINE.cup,
              "KH-DEMO-CUP-12OZ",
              "Ly giấy 12oz logo xanh",
              "REPRINT_REQUESTED",
              "Màu logo nhạt hơn bản duyệt",
            ),
            sku(LINE.lid, "KH-DEMO-LID-90", "Nắp ly 90mm in logo", "APPROVED"),
          ],
          media: [photo(null, "mau-lan-1-chung.jpg")],
        },
        {
          id: MOCK_SAMPLE_ROUND_IDS.waiting,
          roundNo: 2,
          openedAt: "2026-12-02T03:00:00Z",
          physicalSampleSentOn: "2026-12-03",
          skus: [
            sku(LINE.cup, "KH-DEMO-CUP-12OZ", "Ly giấy 12oz logo xanh"),
            sku(LINE.lid, "KH-DEMO-LID-90", "Nắp ly 90mm in logo"),
          ],
          media: [
            photo(LINE.cup, "ly-12oz-mat-truoc.jpg"),
            photo(LINE.cup, "ly-12oz-mat-sau.jpg"),
            photo(LINE.cup, "ly-12oz-xoay.mp4", true),
            photo(LINE.lid, "nap-90-tren.jpg"),
          ],
        },
      ],
    },
    {
      productionOrderId: id("5a3e9003", 3),
      code: "PO-20261120-0003",
      salesOrderId: seededMockOrderId(21),
      status: "SAMPLE_PENDING",
      rounds: [
        {
          id: MOCK_SAMPLE_ROUND_IDS.legacy,
          roundNo: 1,
          openedAt: "2026-11-30T04:00:00Z",
          physicalSampleSentOn: null,
          skus: [sku(LINE.bag, "KH-DEMO-BAG-KRAFT", "Túi giấy kraft quai xoắn")],
          media: [photo(null, "tui-kraft-mau.jpg"), photo(null, "tui-kraft-can-canh.jpg")],
        },
      ],
    },
    {
      productionOrderId: id("5a3e9004", 4),
      code: "PO-20261110-0004",
      salesOrderId: seededMockOrderId(9),
      status: "IN_PRODUCTION",
      rounds: [
        {
          id: MOCK_SAMPLE_ROUND_IDS.approved,
          roundNo: 1,
          openedAt: "2026-11-12T04:00:00Z",
          physicalSampleSentOn: "2026-11-13",
          skus: [sku(LINE.box, "KH-DEMO-BOX-PIZZA", "Hộp pizza 30cm", "APPROVED")],
          media: [photo(LINE.box, "hop-pizza.jpg")],
        },
      ],
    },
  ];
}
