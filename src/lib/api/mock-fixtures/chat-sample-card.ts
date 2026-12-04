/**
 * The mock's answer to a SAMPLE_APPROVAL card (BE ChatCardActions, D137): one SKU when the action names its
 * `productionOrderLineId`, else every SKU still waiting (a card posted before D137 names none). The card stays OPEN
 * while some SKU waits; once all are answered its status is APPROVED when every one was, else REPRINT_REQUESTED.
 */
import type { MockResult } from "./orders";

type Payload = Record<string, unknown>;

interface SampleCard {
  state: string;
  payload: Payload;
  updatedAt?: string;
}

const fail = (status: number, errorCode: string, message: string): MockResult => ({
  status,
  data: { success: false, errorCode, message, timestamp: new Date().toISOString() },
});

const isRecord = (value: unknown): value is Payload =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Answers the card in place; a refusal is returned, success is null (the caller answers the message). */
export function answerSampleCard(
  card: SampleCard,
  action: string,
  body: Payload,
  answeredAt: string,
): MockResult | null {
  const note = typeof body.note === "string" ? body.note.trim() : "";
  if (action === "REQUEST_REPRINT" && !note) {
    return fail(400, "VALIDATION_FAILED", "Vui lòng ghi rõ điểm cần in lại mẫu.");
  }
  const answer = action === "APPROVE" ? "APPROVED" : "REPRINT_REQUESTED";
  const skus = (Array.isArray(card.payload.skus) ? card.payload.skus : []).map((sku): unknown =>
    isRecord(sku) ? { ...sku } : sku,
  );
  const lines = skus.filter(isRecord);
  const line = typeof body.productionOrderLineId === "string" ? body.productionOrderLineId : null;
  const targets = line
    ? lines.filter((sku) => sku.productionOrderLineId === line)
    : lines.filter((sku) => !sku.answer);
  if (line && targets.length === 0) {
    return fail(404, "SAMPLE_ROUND_LINE_NOT_FOUND", "Sản phẩm không có trong lần mẫu này.");
  }
  if (line && targets.some((sku) => sku.answer)) {
    return fail(409, "SAMPLE_ROUND_ANSWERED", "Sản phẩm này đã được trả lời.");
  }
  for (const sku of targets) {
    sku.answer = answer;
    sku.note = answer === "REPRINT_REQUESTED" ? note : null;
  }
  const waiting = lines.some((sku) => !sku.answer);
  const status = waiting
    ? "WAITING"
    : lines.length === 0
      ? answer
      : lines.every((sku) => sku.answer === "APPROVED")
        ? "APPROVED"
        : "REPRINT_REQUESTED";
  card.payload = { ...card.payload, skus, status, ...(waiting ? {} : { answeredAt }) };
  card.state = waiting ? "OPEN" : "ACTED";
  card.updatedAt = answeredAt;
  return null;
}
