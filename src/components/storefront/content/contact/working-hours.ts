import { FACTS } from "@/content/facts";

/** Vietnam keeps one time all year, seven hours ahead. */
const AHEAD = 7 * 60 * 60_000;

/** "08:00" as minutes of the day. */
function minuteOf(clock = ""): number {
  const [hour = 0, minute = 0] = clock.split(":").map(Number);
  return hour * 60 + minute;
}
/** `FACTS.chatHours` in minutes; the days are `FACTS.chatDays`, every one but Sunday. */
const [OPENS, CLOSES] = [0, 1].map((end) => minuteOf(FACTS.chatHours.split("–")[end]));

export type Hours = "in" | "out";

/**
 * Whether `now` (milliseconds) is within the working hours, as they are counted in Vietnam. The clock knows no public
 * holiday, so what is made of this speaks of the hours and never of somebody who is there.
 */
export function hoursAt(now: number): Hours {
  const there = new Date(now + AHEAD);
  const minute = there.getUTCHours() * 60 + there.getUTCMinutes();
  return there.getUTCDay() !== 0 && minute >= OPENS! && minute < CLOSES! ? "in" : "out";
}

/** The same sum for the browser, before the page's scripts have come: it is written into the page (`by-the-clock.tsx`). */
export const HOURS_NOW = `(function(){var t=new Date(Date.now()+${AHEAD}),m=t.getUTCHours()*60+t.getUTCMinutes();return t.getUTCDay()!==0&&m>=${OPENS}&&m<${CLOSES}?"in":"out"})()`;
