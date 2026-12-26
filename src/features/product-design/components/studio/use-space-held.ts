"use client";

import { useEffect, useEffectEvent, useRef, useState, type RefObject } from "react";

import { ownsText } from "./use-studio-shortcuts";

/**
 * Whether Space is held for the stage. It is the stage's with its view in focus, or nothing, and once the pointer has
 * come to the drawing: the tool just picked in the rail still has the focus then. Typed in a field, or pressed on a
 * button come to with the keyboard, it does there what it always does.
 */
export function useSpaceHeld(viewportRef: RefObject<HTMLElement | null>): boolean {
  const [isHeld, setHeld] = useState(false);
  /** Whether the pointer, on the drawing, is what was used last. */
  const isPointing = useRef(false);

  const onPointerMove = useEffectEvent(({ target }: PointerEvent) => {
    isPointing.current = target instanceof Node && !!viewportRef.current?.contains(target);
  });
  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    const { target } = event;
    const isUnused = target === viewportRef.current || target === document.body;
    const isFree = isHeld || isUnused || (isPointing.current && !ownsText(target));
    isPointing.current = false;
    if (event.key !== " " || event.ctrlKey || event.metaKey || event.altKey || !isFree) return;
    event.preventDefault(); // the view would scroll down a page
    setHeld(true);
  });
  const onKeyUp = useEffectEvent((event: KeyboardEvent) => {
    if (event.key !== " " || !isHeld) return;
    event.preventDefault(); // Firefox presses a button in focus as the key comes up
    setHeld(false);
  });

  useEffect(() => {
    // Before what is in focus gets the key: a list would open on it.
    const first = { capture: true };
    // The key may come up in another window.
    const letGo = () => setHeld(false);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("keydown", onKeyDown, first);
    window.addEventListener("keyup", onKeyUp, first);
    window.addEventListener("blur", letGo);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("keydown", onKeyDown, first);
      window.removeEventListener("keyup", onKeyUp, first);
      window.removeEventListener("blur", letGo);
    };
  }, []);
  return isHeld;
}
