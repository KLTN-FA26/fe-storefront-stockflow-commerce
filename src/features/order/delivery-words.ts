/**
 * What the customer reads of a delivery: how it stands, the way it took, why it was not taken, and what the cover of its
 * order says while something about it is still open. Pure.
 */

import { DELIVERY_FAILURE_REASON_LABEL } from "@/lib/domain/delivery-labels";
import { shortfallStatusMeta, type CustomerShortfallCard } from "@/lib/domain/shortfall-card";
import type { StatusMeta } from "@/lib/domain/status-map";
import { formatDate, formatDayMonth, formatTime, vnDayOf } from "@/lib/format/date";
import { formatNumber } from "@/lib/format/number";

import { deliveryFailureStateText, lastDayToAnswer } from "./delivery-failure-labels";

import type { Delivery } from "./deliveries";
import type { CustomerDeliveryFailure } from "./delivery-failure-schemas";

/** How a delivery stands, in the customer's words (kltn-docs 17 §5.2, BR-27). */
export function deliveryStanding(delivery: Delivery): StatusMeta {
  switch (delivery.failures.at(-1)?.state) {
    case "REDELIVERY":
    case "REDELIVERY_SCHEDULED":
      return { label: "Chờ giao lại", tone: "warning" };
    case "AWAITING_CUSTOMER":
      return { label: "Hàng đang giữ ở kho", tone: "warning" };
    case "REDELIVERED":
      return { label: "Đã giao lại", tone: "positive" };
    case "CANCELLED":
      return { label: "Đã dừng phần này", tone: "muted" };
    case "RETURNED":
      return { label: "Hàng đã về kho", tone: "muted" };
    case undefined:
      break;
    default:
      return { label: "Chưa giao được", tone: "danger" };
  }
  switch (delivery.status) {
    case "READY_TO_DISPATCH":
      return { label: "Đang xếp hàng lên xe", tone: "info" };
    case "HANDED_OVER":
      return delivery.arrivedAt
        ? { label: "Xe đã tới nơi", tone: "info" }
        : { label: "Đang trên đường giao", tone: "info" };
    case "DELIVERED":
      return { label: "Đã giao", tone: "positive" };
    case "DELIVERED_WITH_EXCEPTIONS":
      return {
        label:
          delivery.missing > 0
            ? `Đã giao, thiếu ${formatNumber(delivery.missing)} thùng`
            : "Đã giao, có thùng chưa nhận",
        tone: delivery.shortfalls.some(
          ({ status }) => shortfallStatusMeta(status).tone === "positive",
        )
          ? "muted"
          : "warning",
      };
    case "DELIVERY_FAILED":
      return { label: "Chưa giao được", tone: "danger" };
    case "RETURNED":
      return { label: "Hàng đã về kho", tone: "muted" };
    case "CANCELLED":
      return { label: "Đã hủy chuyến", tone: "muted" };
    default:
      return { label: "Đang cập nhật", tone: "muted" };
  }
}

/** The day a delivery is known by: when it left, else when it ended. */
export const deliveryDay = ({ leftAt, endedAt }: Pick<Delivery, "leftAt" | "endedAt">) =>
  leftAt ?? endedAt;

const vnDay = (iso: string) => vnDayOf(new Date(iso));
const dayMonth = (iso: string) => formatDayMonth(new Date(iso));

/** When a step of a delivery was: its time, with its day where that is not the delivery's own. */
function whenOf(delivery: Delivery, iso: string): string {
  // A plain day (`2026-12-21`) has no time to tell.
  if (iso.length === 10) return `ngày ${formatDate(iso)}`;
  const day = deliveryDay(delivery);
  return day && vnDay(iso) !== vnDay(day)
    ? `${formatTime(iso)} ngày ${formatDate(iso)}`
    : formatTime(iso);
}

/** The steps the driver or the warehouse recorded, in their order: "Rời kho 08:05", "Tới nơi 10:05", "Giao xong 10:20". */
function stepsOf(delivery: Delivery): string[] {
  const { leftAt, arrivedAt, endedAt, status } = delivery;
  return [
    leftAt ? `Rời kho ${whenOf(delivery, leftAt)}` : null,
    arrivedAt ? `Tới nơi ${whenOf(delivery, arrivedAt)}` : null,
    endedAt && status.startsWith("DELIVERED") ? `Giao xong ${whenOf(delivery, endedAt)}` : null,
  ].filter((step) => step !== null);
}

const sentence = (steps: readonly string[]) =>
  steps.length > 0
    ? `${steps.map((step, at) => (at === 0 ? step : lowered(step))).join(", ")}.`
    : null;

/** The way of one delivery in a sentence: "Rời kho 08:05, tới nơi 10:05, giao xong 10:20." */
export const deliveryWay = (delivery: Delivery): string | null => sentence(stepsOf(delivery));

/**
 * What the road says in large words of the delivery on it. While all goes well that is the last thing that happened, as
 * the cover above has the state already; the way it took is then what came before. Otherwise its own state: of two
 * deliveries one can have gone wrong.
 */
export function deliveryHeadline(delivery: Delivery): { state: string; way: string | null } {
  const steps = stepsOf(delivery);
  const last = steps.at(-1);
  const well =
    delivery.failures.length === 0 &&
    (delivery.status === "HANDED_OVER" || delivery.status === "DELIVERED");
  return well && last
    ? { state: last, way: sentence(steps.slice(0, -1)) }
    : { state: deliveryStanding(delivery).label, way: sentence(steps) };
}

/** "Lần giao 2, 24/12": which delivery the order is at; null before one has a day. */
export function deliveryName(delivery: Delivery | undefined): string | null {
  const day = delivery && deliveryDay(delivery);
  return delivery && day ? `Lần giao ${delivery.index}, ${dayMonth(day)}` : null;
}

const lowered = (text: string) => `${text.charAt(0).toLocaleLowerCase("vi")}${text.slice(1)}`;

/** Why a delivery was not taken; of one a later try delivered, that the first did not get there. */
export function deliveryReason({ reason, status }: Delivery): string | null {
  if (!reason) return null;
  const why = DELIVERY_FAILURE_REASON_LABEL[reason];
  return status.startsWith("DELIVERED") ? `Lần đầu chưa giao được: ${lowered(why)}.` : `${why}.`;
}

const ANSWER_STATES = new Set(["OPEN", "AWAITING_DECISION", "AWAITING_CUSTOMER"]);
const waitsForAnswer = ({ state }: CustomerDeliveryFailure) => ANSWER_STATES.has(state);
const waitsForChoice = ({ status }: CustomerShortfallCard) => status === "SENT";

/** Something about this delivery waits for the customer's word: what to do with goods brought back or cartons missing. */
export const awaitsCustomer = ({ failures, shortfalls }: Delivery) =>
  failures.some(waitsForAnswer) || shortfalls.some(waitsForChoice);

/** The first of the days the customer is asked to answer by, about what waits for them of one delivery (`2026-12-28`). */
function answerBy({ failures, shortfalls }: Delivery): string | null {
  const days = [
    ...failures.filter(waitsForAnswer).map(lastDayToAnswer),
    ...shortfalls.filter(waitsForChoice).map(({ chooseDueOn }) => chooseDueOn),
  ];
  return days.filter((day): day is string => Boolean(day)).sort()[0] ?? null;
}

/** What the cover of the order says while a delivery is not settled. */
export interface OpenDelivery {
  state: string;
  /** A line for each delivery it is about. */
  says: readonly string[];
  /** The delivery to write to us about, and the first day an answer is due; null when nothing waits for the customer. */
  ask: { delivery: number; day: string | null; by: string | null } | null;
}

const UNSAID_REASONS = new Set(["OTHER", "UNKNOWN"]);

/** "Lần giao 2 (24/12): không gặp được người nhận. Trả lời chậm nhất 31/12." */
function askLine(delivery: Delivery): string {
  const day = deliveryDay(delivery);
  const { reason, missing, shortfalls } = delivery;
  const failure = delivery.failures.find(waitsForAnswer);
  const kept = failure?.state === "AWAITING_CUSTOMER";
  const what = [
    failure && kept ? "hàng đang giữ ở kho chờ Quý khách nhận" : null,
    failure && !kept
      ? reason && !UNSAID_REASONS.has(reason)
        ? lowered(DELIVERY_FAILURE_REASON_LABEL[reason])
        : "chưa giao được"
      : null,
    shortfalls.some(waitsForChoice) ? `thiếu ${formatNumber(missing)} thùng` : null,
  ]
    .filter(Boolean)
    .join(", ");
  const by = answerBy(delivery);
  const answer = by
    ? `Trả lời chậm nhất ${dayMonth(by)}.`
    : kept
      ? "Quý khách nhắn cho chúng tôi để hẹn ngày nhận."
      : "Quý khách nhắn cho chúng tôi cách xử lý.";
  return `Lần giao ${delivery.index}${day ? ` (${dayMonth(day)})` : ""}: ${what}. ${answer}`;
}

/**
 * What the order says of itself while a delivery is not settled, where its own state would still say "on its way": what
 * waits for the customer before what waits for us, goods that never came before cartons that are missing.
 */
export function openDelivery(deliveries: readonly Delivery[]): OpenDelivery | null {
  const waiting = deliveries.filter(awaitsCustomer);
  const first = waiting.find(({ failures }) => failures.some(waitsForAnswer)) ?? waiting[0];
  if (first) {
    const day = deliveryDay(first);
    const failed = first.failures.some(waitsForAnswer);
    const missing = waiting.reduce((sum, delivery) => sum + delivery.missing, 0);
    return {
      state: failed ? deliveryStanding(first).label : `Giao thiếu ${formatNumber(missing)} thùng`,
      says: waiting.map(askLine),
      ask: {
        delivery: first.index,
        day: day ? vnDay(day) : null,
        by:
          waiting
            .map(answerBy)
            .filter((by) => by !== null)
            .sort()[0] ?? null,
      },
    };
  }
  const latest = deliveries[0];
  const decided = latest?.failures.at(-1);
  return latest && decided && ["REDELIVERY", "REDELIVERY_SCHEDULED"].includes(decided.state)
    ? {
        state: deliveryStanding(latest).label,
        says: [deliveryFailureStateText(decided) ?? ""],
        ask: null,
      }
    : null;
}
