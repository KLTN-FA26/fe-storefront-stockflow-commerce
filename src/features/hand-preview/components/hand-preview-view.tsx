"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

import { cn } from "@/lib/cn";

import { Controls } from "./controls";
import { StartPanel } from "./start-panel";
import { useHandPreview } from "./use-hand-preview";

import type { PreviewState } from "../engine/preview";
import type { Product, Thing } from "../engine/things";

/** How to hold each kind of thing, said only while no hand holds it. */
const HOLD: Readonly<Record<Thing["hold"], string>> = {
  wrap: "Khum tay như đang cầm ly",
  palm: "Ngửa lòng bàn tay như đang bưng",
  hang: "Ngửa lòng bàn tay để đỡ túi, hoặc đưa tay lên cao như đang xách",
};
const LIFT = "Đưa tay lên cao và hơi lùi ra xa để thấy trọn túi";
const WAIT = "Đang chuẩn bị…";
const NO_TRACKER = "Máy này chưa nhận được bàn tay. Bạn thử bằng Chrome hoặc Edge mới nhất.";
const NO_THING = "Mẫu 3D chưa dựng được. Bạn đóng lại rồi thử lần nữa giúp mình.";

/** What to tell the visitor now, if anything. */
function hintFor({ tracker, thing, drawn, holding, low }: PreviewState): string {
  if (tracker === "failed") return NO_TRACKER;
  if (thing === "failed") return NO_THING;
  if (tracker === "loading" || thing === "loading" || !drawn) return WAIT;
  if (!holding) return HOLD[thing];
  return low ? LIFT : "";
}

/** One turn of the thing for a drag across this many pixels. */
const DRAG = 620;
const STEP = Math.PI / 12;

type Props = {
  /** Another one is built anew: the page keeps the same one for as long as it is to be held. */
  product: Product;
  /** Where the tracker's files are served. */
  folder: string;
};

/** The camera's picture with the product in the hand, filling its box, and the few controls over it. */
export function HandPreviewView({ product, folder }: Props) {
  const { canvas, camera, state, open, spin, size } = useHandPreview(product, folder);
  const drag = useRef<{ x: number; at: number } | null>(null);
  const hint = hintFor(state);
  // what was said last stays there while it fades
  const [said, setSaid] = useState(hint);
  if (hint && hint !== said) setSaid(hint);

  const turnBy = (angle: number, dt: number) => spin((one) => one.push(angle, dt));
  const down = (event: PointerEvent<HTMLCanvasElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, at: event.timeStamp };
  };
  const move = (event: PointerEvent<HTMLCanvasElement>) => {
    const from = drag.current;
    if (!from) return;
    turnBy(((event.clientX - from.x) / DRAG) * 2 * Math.PI, (event.timeStamp - from.at) / 1000);
    drag.current = { x: event.clientX, at: event.timeStamp };
  };
  const up = () => {
    drag.current = null;
    spin((one) => one.release());
  };
  const key = (event: KeyboardEvent<HTMLCanvasElement>) => {
    const way = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!way) return;
    event.preventDefault();
    turnBy(way * STEP, 0);
    up();
  };

  return (
    <div className="bg-bg-base relative size-full overflow-hidden">
      <div
        ref={camera}
        aria-hidden
        className={cn(
          "absolute inset-0 -scale-x-100 [&>video]:size-full [&>video]:object-cover",
          state.drawn && "invisible",
        )}
      />
      <canvas
        ref={canvas}
        tabIndex={state.drawn ? 0 : -1}
        role="img"
        aria-label={`${product.name} trong tay bạn. Mũi tên trái, phải để xoay.`}
        className={cn(
          "focus-visible:ring-ring/50 relative size-full cursor-grab touch-none outline-none focus-visible:ring-3 focus-visible:ring-inset active:cursor-grabbing",
          !state.drawn && "invisible",
        )}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onKeyDown={key}
      />
      {state.camera === "on" ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center gap-3 p-4 sm:p-6">
          <p
            aria-live="polite"
            className={cn(
              "bg-bg-surface text-ink-primary rounded-full px-4 py-2 shadow-[var(--sh-md)] transition-opacity",
              !hint && "opacity-0",
            )}
          >
            {said}
          </p>
          <Controls
            onSize={size}
            onAuto={(value) =>
              spin((one) => {
                one.auto = value;
              })
            }
          />
        </div>
      ) : (
        <StartPanel camera={state.camera} onOpen={open} />
      )}
    </div>
  );
}
