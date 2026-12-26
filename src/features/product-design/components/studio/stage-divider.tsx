"use client";

import { useRef, type KeyboardEvent, type PointerEvent, type RefObject } from "react";

import { DRAWING_SHARE } from "./drawing-share";

/** How far one press of an arrow key moves the line. */
const KEY_STEP = 0.04;

const clamp = (share: number) => Math.min(Math.max(share, DRAWING_SHARE.min), DRAWING_SHARE.max);
const percent = (share: number) => Math.round(share * 100);

/**
 * The line between the drawing and the 3D product: dragged, or moved with the arrow keys (Home and
 * End: as far as it goes), it gives one of them more room; a double click or Enter puts it back.
 */
export function StageDivider({
  areaRef,
  share,
  onShare,
  onReset,
}: {
  /** The box the two views share. */
  areaRef: RefObject<HTMLElement | null>;
  /** The drawing's part of it. */
  share: number;
  onShare: (share: number) => void;
  onReset: () => void;
}) {
  /** Where on the line it was taken hold of, so it does not jump to the pointer. */
  const grip = useRef<number | null>(null);

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const area = areaRef.current?.getBoundingClientRect();
    if (!area || event.button !== 0) return;
    grip.current = event.clientX - area.left - share * area.width;
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };
  const onPointerMove = (event: PointerEvent) => {
    const area = areaRef.current?.getBoundingClientRect();
    if (grip.current === null || !area?.width) return;
    onShare(clamp((event.clientX - area.left - grip.current) / area.width));
  };
  const letGo = () => {
    grip.current = null;
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const moves: Record<string, () => void> = {
      ArrowLeft: () => onShare(clamp(share - KEY_STEP)),
      ArrowRight: () => onShare(clamp(share + KEY_STEP)),
      Home: () => onShare(DRAWING_SHARE.min),
      End: () => onShare(DRAWING_SHARE.max),
      Enter: onReset,
    };
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    move();
  };

  return (
    <div
      role="separator"
      tabIndex={0}
      aria-orientation="vertical"
      aria-label="Chia chỗ cho bản vẽ và sản phẩm 3D"
      aria-valuemin={percent(DRAWING_SHARE.min)}
      aria-valuemax={percent(DRAWING_SHARE.max)}
      aria-valuenow={percent(share)}
      className="group relative w-3 shrink-0 cursor-col-resize touch-none outline-none before:absolute before:-inset-x-1.5 before:inset-y-0"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={letGo}
      onPointerCancel={letGo}
      onDoubleClick={onReset}
      onKeyDown={onKeyDown}
    >
      <span
        aria-hidden
        className="bg-border-strong group-hover:bg-accent group-focus-visible:bg-accent absolute top-1/2 left-1/2 h-12 w-1 -translate-1/2 rounded-full transition-[height] group-hover:h-24 group-focus-visible:h-full group-active:h-full"
      />
    </div>
  );
}
