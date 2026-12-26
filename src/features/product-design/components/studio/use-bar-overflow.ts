"use client";

import { createContext, useCallback, useContext, useLayoutEffect, useRef, useState } from "react";

/** The bar's gap between controls (`gap-2`), which the plan counts for every group. */
const BAR_GAP = 8;
/** What the "Thêm" button takes when the plan has to add it (36 px and the gap). */
const MORE_WIDTH = 36;
/** Room a hidden group needs beyond its width before it comes back. */
const RESTORE_SLACK = 4;
/** The same for the roomy form of the end slot: every group's rounding adds up here. */
const END_SLACK = 16;

type OverflowGroup = {
  id: string;
  /** The lower, the sooner it is given its place in the row. */
  rank: number;
  /** Measured while it was inline; kept so it can come back once there is room. */
  width: number;
  hidden: boolean;
};

const sum = (groups: readonly OverflowGroup[]) =>
  groups.reduce((width, group) => width + group.width + BAR_GAP, 0);

/**
 * Which groups sit in "Thêm": none while the whole row (`fixed` and every group) fits `available`;
 * otherwise each group, by priority, that does not fit beside the ones placed before it. `fixed`:
 * what never moves, with "Thêm" in it only where that button is there anyway (`claimed`).
 */
function planOverflow({
  available,
  fixed,
  claimed,
  groups,
}: {
  available: number;
  fixed: number;
  claimed: boolean;
  groups: readonly OverflowGroup[];
}): Set<string> {
  // A little slack for what comes back, so a width on the boundary (offsetWidth is rounded) cannot flip it.
  const slack = (hidden: boolean) => (hidden ? RESTORE_SLACK : 0);
  if (fixed + sum(groups) + slack(groups.some((g) => g.hidden)) <= available) return new Set();
  const hidden = new Set<string>();
  let room = available - fixed - (claimed ? 0 : MORE_WIDTH + BAR_GAP);
  for (const group of [...groups].sort((a, b) => a.rank - b.rank)) {
    const width = group.width + BAR_GAP;
    if (width + slack(group.hidden) > room) hidden.add(group.id);
    else room -= width;
  }
  return hidden;
}

type BarOverflowContextValue = {
  readOnly: boolean;
  hidden: ReadonlySet<string>;
  /** The controls need the end slot's room as well: what stands there takes its small form. */
  crowded: boolean;
  /** The content of the "Thêm" popover while it is open; hidden groups are drawn into it. */
  more: HTMLElement | null;
  /** A group is mounted (`width` set while it is inline) or gone (`null`). */
  report(id: string, rank: number, width: number | undefined): void;
  forget(id: string): void;
  /** Something always lives in "Thêm" (a text's outline fields): the button is there. */
  claimMore(): () => void;
};

const NONE: ReadonlySet<string> = new Set();

/** Outside a `ContextBar` every group is inline. */
export const BarOverflowContext = createContext<BarOverflowContextValue>({
  readOnly: false,
  hidden: NONE,
  crowded: false,
  more: null,
  report: () => undefined,
  forget: () => undefined,
  claimMore: () => () => undefined,
});

export const useBarOverflowContext = () => useContext(BarOverflowContext);

const sameSet = (a: ReadonlySet<string>, b: ReadonlySet<string>) =>
  a.size === b.size && [...a].every((id) => b.has(id));

const px = (value: string) => Number.parseFloat(value) || 0;

/**
 * Priority overflow of the context bar. `section` is the bar, `row` its content (as wide as its
 * controls), `end` the right-end slot. After every render and whenever the bar or the row is
 * resized: controls that do not all fit first get the room the end slot can spare (`crowded`), then
 * the groups that still do not fit move into "Thêm" (lowest priority first) and return when there
 * is room again. Each group's width is cached by id while it is inline, so the plan knows what a
 * hidden group would take, and so is the end slot's while it has its roomy form.
 */
export function useBarOverflow(readOnly: boolean) {
  // Callback refs into state: the bar's nodes come and go (nothing selected has no row), and the
  // observer follows them.
  const [section, setSection] = useState<HTMLElement | null>(null);
  const [row, setRow] = useState<HTMLFieldSetElement | null>(null);
  const [end, setEnd] = useState<HTMLDivElement | null>(null);
  const groups = useRef(new Map<string, { rank: number; width: number }>());
  const claims = useRef(0);
  const roomyEnd = useRef(0);
  const [hidden, setHidden] = useState<ReadonlySet<string>>(NONE);
  const [crowded, setCrowded] = useState(false);
  const [more, setMore] = useState<HTMLElement | null>(null);
  const [claimed, setClaimed] = useState(0);
  const [, rerun] = useState(0);

  const report = useCallback((id: string, rank: number, width: number | undefined) => {
    const known = groups.current.get(id);
    groups.current.set(id, { rank, width: width ?? known?.width ?? 0 });
  }, []);
  const forget = useCallback((id: string) => void groups.current.delete(id), []);
  const claimMore = useCallback(() => {
    claims.current += 1;
    setClaimed(claims.current);
    return () => {
      claims.current -= 1;
      setClaimed(claims.current);
    };
  }, []);

  const fit = useCallback(() => {
    const bar = section;
    const content = row;
    if (!bar) return;
    // Whoever is using the end slot keeps it as it is until the focus has left it.
    const uncrowd = () => {
      if (crowded && !end?.contains(document.activeElement)) setCrowded(false);
    };
    if (!content) return uncrowd();
    if (bar.clientWidth === 0) return; // not laid out (hidden, or no layout engine)
    const style = getComputedStyle(bar);
    const inner = bar.clientWidth - px(style.paddingLeft) - px(style.paddingRight);
    const endWidth = end ? end.offsetWidth + BAR_GAP : 0;
    const known = [...groups.current].map(([id, g]) => ({ id, ...g, hidden: hidden.has(id) }));
    const claimed = claims.current > 0;
    const onlyForHidden = hidden.size > 0 && !claimed ? MORE_WIDTH + BAR_GAP : 0;
    const fixed = content.offsetWidth - onlyForHidden - sum(known.filter((g) => !g.hidden));
    const whole = fixed + sum(known);

    if (!crowded) {
      roomyEnd.current = endWidth;
      // The groups are planned once the end slot has given its room.
      if (whole + endWidth > inner) return setCrowded(true);
    } else if (whole + roomyEnd.current + END_SLACK <= inner) uncrowd();

    const next = planOverflow({ available: inner - endWidth, fixed, claimed, groups: known });
    if (!sameSet(next, hidden)) setHidden(next);
  }, [hidden, crowded, section, row, end]);

  // After every render (the children have reported by now), and again when sizes change.
  useLayoutEffect(fit);
  useLayoutEffect(() => {
    if (!section || !row || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => rerun((n) => n + 1));
    for (const node of [section, row, end]) if (node) observer.observe(node);
    return () => observer.disconnect();
  }, [section, row, end]);

  const value: BarOverflowContextValue = {
    readOnly,
    hidden,
    crowded,
    more,
    report,
    forget,
    claimMore,
  };
  return {
    section: setSection,
    row: setRow,
    end: setEnd,
    value,
    showMore: claimed > 0 || hidden.size > 0,
    setMore,
  };
}
