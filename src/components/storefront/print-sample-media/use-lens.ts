import {
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from "react";

import { PRINT_SAMPLE_CONFIG } from "@/constants/print-samples";

import css from "./lens.module.css";

const LEVELS = PRINT_SAMPLE_CONFIG.zoomLevels;
/** How far one press of an arrow key moves a picture that is zoomed, in hundredths of its side. */
const STEP = 12;

const within = (value: number) => Math.min(100, Math.max(0, value));

/**
 * A glass over the pictures on show: a click brings the spot under the pointer nearer, moving the pointer moves over the
 * picture. The spot is kept on the element and not in state: it follows every move of the pointer.
 *
 * `of` is the picture looked at: another one is first seen whole.
 */
export function useLens(of: string | null) {
  const ref = useRef<HTMLDivElement>(null);
  const spot = useRef({ x: 50, y: 50 });
  const [held, setHeld] = useState<{ of: string | null; level: number }>({ of, level: 0 });
  const level = held.of === of ? held.level : 0;

  const aim = (x: number, y: number) => {
    spot.current = { x: within(x), y: within(y) };
    ref.current?.style.setProperty("--x", `${spot.current.x}%`);
    ref.current?.style.setProperty("--y", `${spot.current.y}%`);
  };
  const aimAt = (event: MouseEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    if (box.width === 0 || box.height === 0) return;
    aim(
      ((event.clientX - box.left) / box.width) * 100,
      ((event.clientY - box.top) / box.height) * 100,
    );
  };
  const setLevel = (next: number) =>
    setHeld({ of, level: Math.min(Math.max(next, 0), LEVELS.length - 1) });

  return {
    /** For the element round the pictures; `level` is beside it for what the zoom changes elsewhere. */
    under: {
      ref,
      className: css.under,
      style: { "--zoom": LEVELS[level] ?? 1 } as CSSProperties,
    },
    level,
    nearest: level === LEVELS.length - 1,
    nearer: () => setLevel(level + 1),
    farther: () => setLevel(level - 1),
    onClick: (event: MouseEvent<HTMLElement>) => {
      // The keyboard's click has no place of its own: it looks at the middle.
      if (level === 0) {
        if (event.detail === 0) aim(50, 50);
        else aimAt(event);
      }
      setLevel(level === 0 ? 1 : 0);
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      if (level > 0) aimAt(event);
    },
    /** Moves a zoomed picture with the arrow keys; false when the key was not for it. */
    onArrow: (event: KeyboardEvent) => {
      if (level === 0) return false;
      const { x, y } = spot.current;
      if (event.key === "ArrowLeft") aim(x - STEP, y);
      else if (event.key === "ArrowRight") aim(x + STEP, y);
      else if (event.key === "ArrowUp") aim(x, y - STEP);
      else if (event.key === "ArrowDown") aim(x, y + STEP);
      else return false;
      event.preventDefault();
      return true;
    },
  };
}

export type Lens = ReturnType<typeof useLens>;
