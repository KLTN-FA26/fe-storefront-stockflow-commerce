/**
 * Seed of the customer's print samples (BE CustomerProductionSampleController, D137): production orders with their
 * rounds, each round's SKUs with their photos and answers. The goods are the lines of the seeded orders themselves, so
 * a round and its order always show the same cups and bags. One production order waits on its second round (the first
 * was sent back), one waits on a round sent before answers per SKU (general photos only), one has its sample still in
 * print, and three are approved. Answers follow the BE: each SKU once, a reprint needs a note, the round closes when every
 * SKU is answered.
 */
import { seedMockOrders, seededMockOrderId } from "./orders";

export type Answer = "APPROVED" | "REPRINT_REQUESTED";

export interface MockSampleMedia {
  id: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  video: boolean;
  uploadedAt: string;
  productionOrderLineId: string | null;
  /** Where the mock keeps the picture: what its short-lived link opens, never part of a round as the BE sends it. */
  file: string;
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

const DAY = 86_400_000;
const id = (prefix: string, n: number) => `${prefix}-0000-4000-8000-${String(n).padStart(12, "0")}`;
export const MOCK_SAMPLE_ROUND_IDS = {
  waiting: id("5a3e0002", 2),
  reprinted: id("5a3e0001", 1),
  legacy: id("5a3e0003", 3),
  approved: id("5a3e0004", 4),
  printing: id("5a3e0005", 5),
  delivered: id("5a3e0006", 6),
  packed: id("5a3e0007", 7),
} as const;

/** The orders the samples are printed for: two confirmed ones, two in production, one packed and one shipped. */
const ORDER = {
  waiting: 13,
  legacy: 21,
  printing: 1,
  approved: 9,
  packed: 3,
  delivered: 2,
} as const;

/** What a sample of each product looks like in our trial photographs, by the start of its SKU code. */
const PHOTOS: readonly (readonly [string, readonly string[]])[] = [
  ["CUP-PW", ["/print/cup-front-noel.webp", "/print/cup-side-noel.webp"]],
  ["CUP-PET", ["/print/product-cup-pet.webp"]],
  ["CUP-KR", ["/print/product-cup-kraft.webp"]],
  ["BAG-KB", ["/print/product-bag-kraft-brown.webp"]],
];
const photosOf = (sku: string) => PHOTOS.find(([start]) => sku.startsWith(start))?.[1] ?? [];
/** The kraft cup of the first round: its print sat too low and the foot of the cup cut the name off. */
const SLIPPED = "/print/product-cup-kraft-slipped.webp";
const PARCEL = "/print/process-carton.webp";

export function seedMockPrintSamples(now: Date = new Date()): MockSample[] {
  const orders = new Map(seedMockOrders("CUS-DEMO").map((order) => [order.orderId, order]));
  const ago = (days: number) => new Date(now.getTime() - days * DAY).toISOString();
  let lineSeq = 0;
  let mediaSeq = 0;

  const goodsOf = (order: number) =>
    (orders.get(seededMockOrderId(order))?.lines ?? []).map((line) => ({
      productionOrderLineId: id("5a3e1001", ++lineSeq),
      sku: line.sku,
      name: line.designName ?? line.sku,
    }));
  type Goods = ReturnType<typeof goodsOf>[number];

  // Our trial pictures are cut out of their ground, which a JPEG from a phone never is: they say so by their type.
  const photo = (line: string | null, file: string, uploadedAt: string): MockSampleMedia => ({
    id: id("5a3e2000", ++mediaSeq),
    fileName: `mau-in-${mediaSeq}.webp`,
    contentType: "image/webp",
    sizeBytes: 380_000,
    video: false,
    uploadedAt,
    productionOrderLineId: line,
    file,
  });
  const ownPhotos = (goods: readonly Goods[], at: string) =>
    goods.flatMap((one) =>
      photosOf(one.sku).map((file) => photo(one.productionOrderLineId, file, at)),
    );
  const asked = (goods: Goods): MockSampleSku => ({
    ...goods,
    answer: null,
    note: null,
    answeredAt: null,
  });
  const approved = (goods: Goods, answeredAt: string): MockSampleSku => ({
    ...goods,
    answer: "APPROVED",
    note: null,
    answeredAt,
  });

  // The kraft cup leads the round: it is the one the customer sent back.
  const reprinted = goodsOf(ORDER.waiting).sort(
    (a, b) => Number(b.sku.startsWith("CUP-KR")) - Number(a.sku.startsWith("CUP-KR")),
  );
  const [sentBack, ...kept] = reprinted;
  const legacy = goodsOf(ORDER.legacy);
  const printing = goodsOf(ORDER.printing);
  const running = goodsOf(ORDER.approved);
  const packed = goodsOf(ORDER.packed);
  const shipped = goodsOf(ORDER.delivered);

  return [
    {
      productionOrderId: id("5a3e9001", 1),
      code: "PO-20261125-0001",
      salesOrderId: seededMockOrderId(ORDER.waiting),
      status: "SAMPLE_PENDING",
      rounds: [
        {
          id: MOCK_SAMPLE_ROUND_IDS.reprinted,
          roundNo: 1,
          openedAt: ago(7),
          physicalSampleSentOn: null,
          skus: [
            ...(sentBack
              ? [
                  {
                    ...sentBack,
                    answer: "REPRINT_REQUESTED" as const,
                    note: "Hình in bị lệch xuống, chữ ở đáy ly bị cắt mất.",
                    answeredAt: ago(6),
                  },
                ]
              : []),
            ...kept.map((goods) => approved(goods, ago(6))),
          ],
          media: [
            ...(sentBack ? [photo(sentBack.productionOrderLineId, SLIPPED, ago(7))] : []),
            ...ownPhotos(kept, ago(7)),
          ],
        },
        {
          id: MOCK_SAMPLE_ROUND_IDS.waiting,
          roundNo: 2,
          openedAt: ago(1),
          physicalSampleSentOn: ago(1).slice(0, 10),
          skus: reprinted.map(asked),
          media: [...ownPhotos(reprinted, ago(1)), photo(null, PARCEL, ago(1))],
        },
      ],
    },
    {
      productionOrderId: id("5a3e9003", 3),
      code: "PO-20261120-0003",
      salesOrderId: seededMockOrderId(ORDER.legacy),
      status: "SAMPLE_PENDING",
      rounds: [
        {
          id: MOCK_SAMPLE_ROUND_IDS.legacy,
          roundNo: 1,
          openedAt: ago(2),
          physicalSampleSentOn: null,
          skus: legacy.map(asked),
          media: legacy.flatMap((goods) =>
            photosOf(goods.sku).map((file) => photo(null, file, ago(2))),
          ),
        },
      ],
    },
    {
      productionOrderId: id("5a3e9005", 5),
      code: "PO-20261222-0005",
      salesOrderId: seededMockOrderId(ORDER.printing),
      status: "SAMPLE_PENDING",
      rounds: [
        {
          id: MOCK_SAMPLE_ROUND_IDS.printing,
          roundNo: 1,
          openedAt: ago(1),
          physicalSampleSentOn: null,
          skus: printing.map(asked),
          media: [],
        },
      ],
    },
    {
      productionOrderId: id("5a3e9004", 4),
      code: "PO-20261110-0004",
      salesOrderId: seededMockOrderId(ORDER.approved),
      status: "IN_PRODUCTION",
      rounds: [
        {
          id: MOCK_SAMPLE_ROUND_IDS.approved,
          roundNo: 1,
          openedAt: ago(12),
          physicalSampleSentOn: ago(12).slice(0, 10),
          skus: running.map((goods) => approved(goods, ago(11))),
          media: ownPhotos(running, ago(12)),
        },
      ],
    },
    {
      productionOrderId: id("5a3e9007", 7),
      code: "PO-20261008-0007",
      salesOrderId: seededMockOrderId(ORDER.packed),
      status: "RECEIVED",
      rounds: [
        {
          id: MOCK_SAMPLE_ROUND_IDS.packed,
          roundNo: 1,
          openedAt: ago(64),
          physicalSampleSentOn: null,
          skus: packed.map((goods) => approved(goods, ago(62))),
          media: ownPhotos(packed, ago(64)),
        },
      ],
    },
    {
      productionOrderId: id("5a3e9006", 6),
      code: "PO-20261006-0006",
      salesOrderId: seededMockOrderId(ORDER.delivered),
      status: "RECEIVED",
      rounds: [
        {
          id: MOCK_SAMPLE_ROUND_IDS.delivered,
          roundNo: 1,
          openedAt: ago(74),
          physicalSampleSentOn: null,
          skus: shipped.map((goods) => approved(goods, ago(73))),
          media: ownPhotos(shipped, ago(74)),
        },
      ],
    },
  ];
}
