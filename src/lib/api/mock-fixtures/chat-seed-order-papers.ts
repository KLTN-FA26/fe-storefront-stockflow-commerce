/**
 * The papers of a seeded order as its chat cards carry them, and its deal, read from the order itself: the talk, the
 * docket beside it and the order's own page then say the same names, totals and dates.
 *
 * Mock layer only.
 */

import { goodsName } from "@/lib/domain/goods-name";

import { DAY } from "./chat-seed-writer";
import {
  MOCK_COMPANY_BANK,
  mockContractNumber,
  mockInstallmentId,
  mockInstallmentsOf,
  mockOrderInstallments,
  mockPaymentProgress,
} from "./installments";
import { createMockOrderBook, type MockOrder, type MockShipment } from "./orders";
import { MOCK_SAMPLE_ROUND_IDS, seedMockPrintSamples } from "./print-samples-seed";

import type { MockDeal } from "./chat-deals";
import type { Payload } from "./chat-seed-writer";

export interface MockProject {
  id: string;
  name: string;
}

/** When an order reached a step of its way, else when it was placed. */
export const reachedAt = (order: MockOrder, status: MockOrder["status"]) =>
  order.history.find((step) => step.status === status)?.occurredAt ?? order.placedAt;

const ofProject = (project: MockProject | null) =>
  project ? { projectId: project.id, projectName: project.name } : {};

/** The accepted quote the order was made from. */
function quotePaper(order: MockOrder, project: MockProject | null): Payload {
  const quoteId = order.sourceQuoteId ?? order.orderId;
  const at = (days: number) => new Date(Date.parse(order.placedAt) + days * DAY).toISOString();
  return {
    id: quoteId,
    quoteId,
    kind: "STANDARD",
    number: order.sourceQuoteNumber,
    ...ofProject(project),
    status: "CONVERTED",
    revision: 1,
    sentAt: at(-5),
    validUntil: at(9),
    lines: order.lines.map((line, index) => ({
      id: line.lineId,
      lineNo: index + 1,
      sku: line.sku,
      name: goodsName(line) ?? line.sku,
      designName: line.designName ?? null,
      productName: line.productName ?? null,
      variantName: line.variantName ?? null,
      cartons: line.cartons,
      acceptedCartons: line.cartons,
      unitsPerCarton: line.unitsPerCarton,
      units: line.quantity,
      unitPrice: line.unitPrice,
      lineTotal: line.lineTotal,
    })),
    proposedTotal: order.totalAmount,
    acceptedTotal: order.totalAmount,
    convertedOrderId: order.orderId,
    convertedOrderNumber: order.orderNumber,
    version: 4,
    currency: order.currency,
  };
}

function contractPaper(order: MockOrder): Payload {
  const id = mockInstallmentId(order.orderId, 0);
  return {
    id,
    contractId: id,
    number: mockContractNumber(order),
    orderId: order.orderId,
    orderNumber: order.orderNumber,
    status: order.status === "COMPLETED" ? "COMPLETED" : "SIGNED",
    totalAmount: order.totalAmount,
    currency: order.currency,
    freeSampleRounds: 2,
    paymentPlan: (mockInstallmentsOf(order) ?? []).map(
      ({ seq, name, milestone, amount, dueDays }) => ({
        seq,
        name,
        milestone,
        amount,
        percent: Math.round((amount / order.totalAmount) * 100),
        ...(dueDays === undefined ? {} : { dueDays }),
      }),
    ),
    signedOn: order.placedAt.slice(0, 10),
    documentPath: `/api/v1/orders/me/${order.orderId}/contract/document`,
  };
}

/** What is owed of one installment, with the account and the code the order's page shows for it. */
function transferPaper(
  order: MockOrder,
  project: MockProject | null,
  seq: number,
  today: Date,
): Payload {
  const part = (mockInstallmentsOf(order, today) ?? []).find((row) => row.seq === seq);
  if (!part) throw new Error(`Order ${order.orderNumber} has no installment ${seq}`);
  const { installmentId, contractId, contractNumber, name, amount, outstanding, status } = part;
  return {
    installmentId,
    contractId,
    contractNumber,
    ...ofProject(project),
    orderId: order.orderId,
    orderNumber: order.orderNumber,
    seq,
    name,
    amount: outstanding,
    installmentAmount: amount,
    currency: order.currency,
    ...(part.dueDate ? { dueDate: part.dueDate } : {}),
    overdue: part.overdue,
    status,
    transferContent: part.transferReference,
    bank: MOCK_COMPANY_BANK,
    vietQr:
      outstanding > 0
        ? `MOCK-VIETQR|${MOCK_COMPANY_BANK.accountNumber}|${outstanding}|${part.transferReference}`
        : null,
  };
}

/** The issued invoices of a delivered order, as its own page lists them. */
export function invoicesOf(order: MockOrder): Payload[] {
  const answer = createMockOrderBook(order.customerId, [order]).myEInvoices({
    orderId: order.orderId,
  }).data as { data: { items: Payload[] } };
  return answer.data.items.map((invoice) => ({
    ...invoice,
    currency: order.currency,
    hasPdf: true,
    hasXml: true,
  }));
}

/** D137: the two sample rounds of the order that waits for its second one, with the photos and answers they have. */
export function sampleOf(order: MockOrder, today: Date): { reprinted: Payload; waiting: Payload } {
  const rounds = seedMockPrintSamples(today)
    .filter((sample) => sample.salesOrderId === order.orderId)
    .flatMap((sample) => sample.rounds);
  const paper = (roundId: string, status: string): Payload => {
    const round = rounds.find((one) => one.id === roundId);
    if (!round) throw new Error(`Order ${order.orderNumber} has no sample round ${roundId}`);
    const { roundNo, physicalSampleSentOn, openedAt, skus, media } = round;
    return {
      roundId,
      roundNo,
      salesOrderId: order.orderId,
      status,
      physicalSampleSentOn,
      openedAt,
      answeredAt: skus.at(0)?.answeredAt ?? null,
      skus: skus.map((sku) => ({
        ...sku,
        media: media
          .filter((one) => one.productionOrderLineId === sku.productionOrderLineId)
          .map(({ id, fileName, contentType, video }) => ({ id, fileName, contentType, video })),
      })),
      media: media
        .filter((one) => one.productionOrderLineId === null)
        .map(({ id, fileName, contentType, video }) => ({ id, fileName, contentType, video })),
    };
  };
  return {
    reprinted: paper(MOCK_SAMPLE_ROUND_IDS.reprinted, "REPRINT_REQUESTED"),
    waiting: paper(MOCK_SAMPLE_ROUND_IDS.waiting, "WAITING"),
  };
}

/** How many cartons one shipment of the order carried; all of them where it left as a whole. */
function cartonsOf(order: MockOrder, trip?: MockShipment): number {
  const carried = (line: MockOrder["lines"][number]) => {
    if (!trip) return line.cartons ?? 0;
    const pieces = trip.lines.find(({ lineId }) => lineId === line.lineId)?.quantity ?? 0;
    return Math.round(pieces / (line.unitsPerCarton ?? 1));
  };
  return order.lines.reduce((sum, line) => sum + carried(line), 0);
}

/** The cards of an order, by kind. `project`: the design project they are filed under, if any. */
export const papersOf = (order: MockOrder, project: MockProject | null, today: Date) => ({
  quote: () => quotePaper(order, project),
  contract: () => contractPaper(order),
  transfer: (seq: number) => transferPaper(order, project, seq, today),
  progress: (stage: string, fields: Payload = {}): Payload => {
    const cartons = cartonsOf(order);
    return {
      orderId: order.orderId,
      orderNumber: order.orderNumber,
      batchSeq: 1,
      stage,
      cartonsOrdered: cartons,
      cartonsReceived: stage === "ARRIVED" ? cartons : 0,
      ...fields,
    };
  },
  shipped: (shipmentCode: string, status: string, occurredAt: string) => ({
    orderId: order.orderId,
    orderNumber: order.orderNumber,
    shipmentCode,
    status,
    packageCount: cartonsOf(
      order,
      order.shipments?.find((trip) => trip.shipmentCode === shipmentCode),
    ),
    occurredAt,
  }),
});

/** The order as a deal of the chat: its numbers, how much is paid, what has left and what was invoiced. */
export function dealOfOrder(order: MockOrder, project: MockProject | null): MockDeal {
  const quoteId = order.sourceQuoteId ?? order.orderId;
  const plan = mockOrderInstallments(order);
  const progress = mockPaymentProgress(order);
  const delivered = order.status === "DELIVERED" || order.status === "COMPLETED";
  return {
    key: quoteId,
    projectId: project?.id ?? null,
    quote: {
      id: quoteId,
      number: order.sourceQuoteNumber ?? "",
      status: "CONVERTED",
      visible: true,
    },
    order: {
      id: order.orderId,
      number: order.orderNumber,
      status: order.status,
      total: order.totalAmount,
      currency: order.currency,
      visible: true,
    },
    contract: {
      id: mockInstallmentId(order.orderId, 0),
      number: mockContractNumber(order),
      status: order.status === "PENDING_CONTRACT" ? "SENT" : "SIGNED",
      visible: true,
    },
    installments: plan
      ? {
          paid: progress.installmentsPaid,
          total: progress.installmentsTotal,
          paidAmount: plan.paid,
          totalAmount: plan.total,
          outstanding: plan.outstanding,
          ...(progress.nextDueDate ? { nextDueDate: progress.nextDueDate } : {}),
          ...(progress.nextDueAmount ? { nextDueAmount: progress.nextDueAmount } : {}),
        }
      : null,
    shipping: {
      deliveryBatches: 0,
      shipments: (order.shipments ?? []).map((shipment, index) => ({
        id: shipment.shipmentId,
        code: shipment.shipmentCode,
        status: shipment.status,
        deliveryBatchSeq: index + 1,
        handedOverAt: shipment.handedOverAt,
        ...(shipment.outcomeAt ? { outcomeAt: shipment.outcomeAt } : {}),
      })),
    },
    invoices: delivered ? invoicesOf(order).filter(({ status }) => status === "ISSUED") : [],
  };
}
