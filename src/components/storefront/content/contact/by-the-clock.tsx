"use client";

import { type ComponentProps, useSyncExternalStore } from "react";

import { CONTACT } from "@/content/pages/contact";

import { hoursAt, HOURS_NOW, type Hours } from "./working-hours";

/** Often enough for a lamp that goes out at half past five. */
const EVERY = 10_000;
export const everyMoment = (look: () => void) => {
  const clock = window.setInterval(look, EVERY);
  document.addEventListener("visibilitychange", look);
  return () => {
    window.clearInterval(clock);
    document.removeEventListener("visibilitychange", look);
  };
};

/** Nothing on the server: the page is made once, for every hour of the day. */
const useHours = (): Hours | undefined =>
  useSyncExternalStore<Hours | undefined>(
    everyMoment,
    () => hoursAt(Date.now()),
    () => undefined,
  );

/**
 * For the page as served. Reached by a link the page is drawn by the browser, which knows the hour from the start; a
 * script would not run there, and React complains of one that could.
 */
function AsServed({ run }: { run: string }) {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: run }}
    />
  );
}

/** One picture for the hours and one for after them, as `getImageProps` lists their sizes. */
type HoursPictures = Record<Hours, string | undefined> & { sizes: string };

/** Sends for the picture of this hour at once; the page itself would only ask for it when it has been laid out. */
const sendFor = ({ sizes, ...pictures }: HoursPictures) =>
  `var l=document.createElement("link");l.rel="preload";l.as="image";l.fetchPriority="high";l.imageSizes=${JSON.stringify(sizes)};l.imageSrcset=${JSON.stringify(pictures)}[h];document.head.append(l);`;

/**
 * Tells what stands in it whether it is working hours: `data-hours` is `in` or `out`, from the first frame on and for
 * as long as the page is open. Without a script there is none, and the lamp is lit.
 */
export function ByTheClock({
  children,
  pictures,
  ...rest
}: ComponentProps<"div"> & { pictures: HoursPictures }) {
  const hours = useHours();
  return (
    <div {...rest} data-hours={hours} suppressHydrationWarning>
      <AsServed
        run={`(function(){var h=document.currentScript.parentElement.dataset.hours=${HOURS_NOW};${sendFor(pictures)}})()`}
      />
      {children}
    </div>
  );
}

/** The hour in words; the server's words are true at any hour. */
export function HoursState({ className }: { className?: string }) {
  const hours = useHours();
  const { always, in: within, out } = CONTACT.hours.states;
  return (
    <>
      <p role="status" className={className} suppressHydrationWarning>
        {hours === undefined ? always : { in: within, out }[hours]}
      </p>
      <AsServed
        run={`document.currentScript.previousElementSibling.textContent=${JSON.stringify({ in: within, out })}[${HOURS_NOW}]`}
      />
    </>
  );
}
