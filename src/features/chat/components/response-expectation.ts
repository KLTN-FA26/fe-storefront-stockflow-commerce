import { expectedAt } from "../when";

interface Expectation {
  /** BE `expectedResponseAt`: absent when nothing is awaited or the conversation ended. */
  expectedResponseAt?: string | null | undefined;
  withinBusinessHours?: boolean | null | undefined;
}

/** Outside business hours nothing is lost: it is answered when the shift begins. */
export const OUT_OF_HOURS = "Ngoài giờ làm việc, chúng tôi trả lời khi vào ca.";

/**
 * What to promise about our answer (16 §4.1 step 3): the time the BE expects it by while a message waits; outside
 * business hours, that it comes with the next shift. Nothing else: hours alone promise no answer (SF-UX-27).
 */
export function responseExpectationText(
  { expectedResponseAt, withinBusinessHours }: Expectation,
  now: Date = new Date(),
): string | null {
  if (!expectedResponseAt) return withinBusinessHours === false ? OUT_OF_HOURS : null;
  // The BE keeps the hour of a first answer until that answer comes: once past, it is no promise any more.
  if (new Date(expectedResponseAt) <= now) return null;
  const hour = expectedAt(expectedResponseAt, now);
  // Outside business hours the hour is that of the next opening: nobody answers before it.
  return withinBusinessHours === false
    ? `Chúng tôi trả lời từ ${hour}`
    : `Dự kiến trả lời trước ${hour}`;
}
