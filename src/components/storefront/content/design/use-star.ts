import {
  type KeyboardEvent,
  type PointerEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { moveOnce } from "./first-move";
import { gripAt, holdAt, steppedBy } from "./grip";
import type { Light } from "./lights";
import { type Place, placed, placeOf, type Rule, ruleAt } from "./template";

/** How long another rule must hold before it is shown: a line only brushed on the way says nothing. */
const BRUSHED = 90;
/** How long after the last key the finding is read out. */
const RESTED = 500;

/** Whether it jumps instead of moving; so it does where there is nothing to ask, as in a test. */
const still = () => !window.matchMedia?.("(prefers-reduced-motion: no-preference)").matches;
const same = (one: Place, other: Place) => one.angle === other.angle && one.radius === other.radius;
const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);

/**
 * The star of the print as a piece to be moved: held by the pointer, stepped by the arrow keys, or sent where a rule
 * breaks. It is moved without React, which hears only of another rule. When the page opens it makes one such move by
 * itself, so that one sees it can be moved.
 */
export function useStar({ places: [home], outline }: Light) {
  const stage = useRef<HTMLDivElement>(null);
  const [rule, setRule] = useState<Rule | null>(null);
  /** Where a pressed rule has sent the star, while it is on its way. */
  const [aim, setAim] = useState<Rule | "HOME" | null>(null);
  const [moving, setMoving] = useState(false);
  /** What is read out: the finding where the star was last put down by somebody. */
  const [found, setFound] = useState<{ rule: Rule | null } | null>(null);

  const now = useRef<{ place: Place; rule: Rule | null; frame: number; taken: boolean }>({
    place: home,
    rule: null,
    frame: 0,
    taken: false,
  });
  const timers = useRef<Record<"rule" | "rest", ReturnType<typeof setTimeout> | undefined>>({
    rule: undefined,
    rest: undefined,
  });
  const held = useRef<{ carry: ReturnType<typeof holdAt>; moved: boolean } | null>(null);

  const put = useCallback(
    (place: Place) => {
      now.current.place = place;
      const box = stage.current;
      box?.querySelectorAll("[data-star]").forEach((star) => {
        star.setAttribute("transform", placed(place));
      });
      box?.querySelector<HTMLElement>("[data-grip]")?.style.setProperty("transform", gripAt(place));
      const broken = ruleAt(place, outline);
      if (broken === now.current.rule) return;
      now.current.rule = broken;
      clearTimeout(timers.current.rule);
      timers.current.rule = setTimeout(() => setRule(broken), BRUSHED);
    },
    [outline],
  );
  const settle = useCallback(() => {
    clearTimeout(timers.current.rule);
    setRule(now.current.rule);
    setAim(null);
    setMoving(false);
  }, []);
  const say = () => setFound({ rule: now.current.rule });

  const glide = useCallback(
    (to: Place, ms: number, then: () => void) => {
      cancelAnimationFrame(now.current.frame);
      setMoving(true);
      const { place: from } = now.current;
      const start = performance.now();
      const step = (time: number) => {
        const share = still() ? 1 : ease(Math.min(1, Math.max(0, time - start) / ms));
        put({
          angle: from.angle + (to.angle - from.angle) * share,
          radius: from.radius + (to.radius - from.radius) * share,
        });
        if (share < 1) now.current.frame = requestAnimationFrame(step);
        else then();
      };
      step(start);
    },
    [put],
  );
  /** Somebody has a hand on it: it moves by itself no more. */
  const take = () => {
    now.current.taken = true;
    cancelAnimationFrame(now.current.frame);
    clearTimeout(timers.current.rest);
  };

  useEffect(() => {
    const { current: state } = now;
    const { current: waits } = timers;
    put(home);
    settle();
    const stop =
      state.taken || still()
        ? undefined
        : moveOnce(home, outline, { glide, settle, free: () => !state.taken });
    return () => {
      stop?.();
      clearTimeout(waits.rule);
      clearTimeout(waits.rest);
      cancelAnimationFrame(state.frame);
    };
  }, [glide, home, outline, put, settle]);

  const send = (to: Rule | "HOME") => {
    take();
    setAim(to);
    glide(to === "HOME" ? home : placeOf(to, home, outline), 650, () => {
      settle();
      say();
    });
  };

  const grip = useMemo(
    () => ({ "data-grip": "", style: { transform: gripAt(home) } }) as const,
    [home],
  );
  return {
    stage,
    rule,
    moving,
    pressed: aim ? (aim === "HOME" ? null : aim) : rule,
    found,
    send,
    grip: {
      ...grip,
      onPointerDown(event: PointerEvent<HTMLElement>) {
        const box = stage.current?.getBoundingClientRect();
        if (event.button || !box) return;
        take();
        setAim(null);
        setMoving(true);
        event.currentTarget.setPointerCapture(event.pointerId);
        held.current = { carry: holdAt(event, box, now.current.place), moved: false };
      },
      onPointerMove(event: PointerEvent<HTMLElement>) {
        const from = held.current;
        if (!from) return;
        from.moved = true;
        put(from.carry(event));
      },
      onPointerUp: () => {
        settle();
        if (held.current?.moved) say();
      },
      onPointerCancel: settle,
      onLostPointerCapture: () => {
        // The click that ends a move comes after this and must not send the star home.
        setTimeout(() => (held.current = null));
      },
      onClick: () => {
        if (!held.current?.moved && !same(now.current.place, home)) send("HOME");
      },
      onKeyDown(event: KeyboardEvent<HTMLElement>) {
        const to = steppedBy(event, now.current.place);
        if (!to) return;
        event.preventDefault();
        take();
        setAim(null);
        setMoving(true);
        put(to);
        timers.current.rest = setTimeout(() => {
          settle();
          say();
        }, RESTED);
      },
    },
  };
}
