/**
 * The mock of the customer's print-sample endpoints (BE CustomerProductionSampleController, D137) over the seed in
 * `print-samples-seed.ts`: pages waiting first, a round with its production order, a photo's link, and the answers per
 * SKU - each SKU once, a reprint with a note, the round closed when every SKU is answered.
 */
import { seedMockOrders, type MockResult } from "./orders";
import {
  seedMockPrintSamples,
  type Answer,
  type MockSample,
  type MockSampleMedia,
  type MockSampleRound,
} from "./print-samples-seed";

export { MOCK_SAMPLE_ROUND_IDS } from "./print-samples-seed";

const ok = (data: unknown): MockResult => ({
  status: 200,
  data: { success: true, data, timestamp: new Date().toISOString() },
});
const fail = (status: number, errorCode: string, message: string): MockResult => ({
  status,
  data: { success: false, errorCode, message, timestamp: new Date().toISOString() },
});

interface AnswerBody {
  productionOrderLineId: string;
  answer: Answer;
  note: string;
}

/** The request's answers as the BE validates them (@NotNull, enum), or null for a 400. */
function readAnswers(body: unknown): AnswerBody[] | null {
  const answers: unknown =
    typeof body === "object" && body !== null ? Reflect.get(body, "answers") : null;
  if (!Array.isArray(answers) || answers.length === 0) return null;
  const read: AnswerBody[] = [];
  for (const raw of answers as unknown[]) {
    if (typeof raw !== "object" || raw === null) return null;
    const line: unknown = Reflect.get(raw, "productionOrderLineId");
    const answer: unknown = Reflect.get(raw, "answer");
    const note: unknown = Reflect.get(raw, "note");
    if (typeof line !== "string" || (answer !== "APPROVED" && answer !== "REPRINT_REQUESTED"))
      return null;
    read.push({
      productionOrderLineId: line,
      answer,
      note: typeof note === "string" ? note.trim() : "",
    });
  }
  return read;
}

/** A round with nothing to look at yet is still being printed: it waits for its photos, not for the customer. */
const statusOf = (round: MockSampleRound) => {
  if (round.skus.some((s) => !s.answer)) return round.media.length > 0 ? "WAITING" : "NEEDS_MEDIA";
  return round.skus.every((s) => s.answer === "APPROVED") ? "APPROVED" : "REPRINT_REQUESTED";
};

const isAnswered = (round: MockSampleRound) => round.skus.every((s) => s.answer);

const mediaView = ({ file: _file, ...media }: MockSampleMedia) => media;

const roundView = (round: MockSampleRound) => ({
  id: round.id,
  roundNo: round.roundNo,
  openedAt: round.openedAt,
  physicalSampleSentOn: round.physicalSampleSentOn,
  result: isAnswered(round) ? statusOf(round) : null,
  media: round.media.map(mediaView),
  status: statusOf(round),
  pendingSkuCount: round.skus.filter((s) => !s.answer).length,
  skus: round.skus.map((s) => ({
    ...s,
    media: round.media
      .filter((m) => m.productionOrderLineId === s.productionOrderLineId)
      .map(mediaView),
  })),
});

/** The seeded orders' numbers (ids and numbers do not depend on the customer): what a sample names (K12). */
const ORDER_NUMBERS = new Map(seedMockOrders("CUS-DEMO").map((o) => [o.orderId, o.orderNumber]));

const sampleView = (sample: MockSample) => {
  const waiting = sample.rounds.find((round) => statusOf(round) === "WAITING");
  return {
    productionOrderId: sample.productionOrderId,
    code: sample.code,
    salesOrderId: sample.salesOrderId,
    // BE SampleResponse.salesOrderNumber (K12); null when the order cannot be read.
    salesOrderNumber: ORDER_NUMBERS.get(sample.salesOrderId) ?? null,
    status: sample.status,
    waitingRoundId: sample.status === "SAMPLE_PENDING" ? (waiting?.id ?? null) : null,
    rounds: sample.rounds.map(roundView),
  };
};

export function createMockPrintSampleBook(now: () => Date = () => new Date()) {
  const samples = seedMockPrintSamples(now());
  const find = (roundId: string) => {
    for (const sample of samples) {
      const round = sample.rounds.find((r) => r.id === roundId);
      if (round) return { sample, round };
    }
    return null;
  };
  const missing = () => fail(404, "SAMPLE_ROUND_NOT_FOUND", "Không tìm thấy lần mẫu in.");
  const ordered = () =>
    [...samples].sort(
      (a, b) =>
        Number(Boolean(sampleView(b).waitingRoundId)) -
        Number(Boolean(sampleView(a).waitingRoundId)),
    );

  return {
    /** GET /customer/production-samples/rounds */
    page(page: number, size: number): MockResult {
      const all = ordered();
      const items = all.slice(page * size, page * size + size).map(sampleView);
      const totalPages = Math.ceil(all.length / size);
      return ok({
        items,
        page,
        size,
        totalElements: all.length,
        totalPages,
        hasNext: page + 1 < totalPages,
        hasPrevious: page > 0,
      });
    },
    /** GET /customer/production-samples */
    awaiting: (): MockResult =>
      ok(
        ordered()
          .map(sampleView)
          .filter((s) => s.waitingRoundId),
      ),
    /** GET /customer/production-samples/{roundId} */
    round(roundId: string): MockResult {
      const found = find(roundId);
      return found ? ok(sampleView(found.sample)) : missing();
    },
    /** GET …/{roundId}/media/{mediaId}/view-url */
    mediaLink(roundId: string, mediaId: string): MockResult {
      const media = find(roundId)?.round.media.find((m) => m.id === mediaId);
      if (!media) return missing();
      return ok({
        url: media.file,
        expiresAt: new Date(now().getTime() + 300_000).toISOString(),
      });
    },
    /** POST …/{roundId}/answers */
    answer(roundId: string, body: unknown): MockResult {
      const found = find(roundId);
      if (!found) return missing();
      const answers = readAnswers(body);
      if (!answers) return fail(400, "VALIDATION_FAILED", "answers is required");
      const lines = answers.map((a) => a.productionOrderLineId);
      if (new Set(lines).size !== lines.length)
        return fail(400, "VALIDATION_FAILED", "A SKU is answered once");
      const { sample, round } = found;
      if (sampleView(sample).waitingRoundId !== round.id)
        return fail(409, "PRODUCTION_ORDER_STATUS_INVALID", "Lần mẫu không còn chờ trả lời.");
      for (const a of answers) {
        const target = round.skus.find((s) => s.productionOrderLineId === a.productionOrderLineId);
        if (!target)
          return fail(404, "SAMPLE_ROUND_LINE_NOT_FOUND", "Sản phẩm không có trong lần mẫu này.");
        if (target.answer)
          return fail(409, "SAMPLE_ROUND_ANSWERED", "Sản phẩm này đã được trả lời.");
        if (a.answer === "REPRINT_REQUESTED" && !a.note)
          return fail(400, "VALIDATION_FAILED", "Vui lòng ghi rõ điểm cần in lại.");
      }
      for (const a of answers) {
        const target = round.skus.find((s) => s.productionOrderLineId === a.productionOrderLineId);
        if (!target) continue;
        target.answer = a.answer;
        target.note = a.answer === "REPRINT_REQUESTED" ? a.note : null;
        target.answeredAt = now().toISOString();
      }
      if (statusOf(round) === "APPROVED") sample.status = "IN_PRODUCTION";
      return ok(sampleView(sample));
    },
  };
}

export type MockPrintSampleBook = ReturnType<typeof createMockPrintSampleBook>;
