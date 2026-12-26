"use client";

import { useCallback, useEffect, useEffectEvent, type RefObject } from "react";

import { groupIdOf, resolveShortcut, type ShortcutKeyEvent } from "../../engine";
import {
  duplicateSelection,
  nudgeSelection,
  removeSelection,
  restackSelection,
} from "./element-actions";
import { useStudio } from "./studio-context";
import { useStudioPanel } from "./studio-panel-context";
import { isOptionsOnly } from "./studio-tools";
import { useTextEditing } from "./text-editing";

export type StudioKeyEvent = ShortcutKeyEvent & { altKey: boolean };

/**
 * Controls that use the keys themselves (typing, arrows, Delete): a key pressed there is theirs,
 * never a studio shortcut (spec §6.2).
 */
const OWNS_KEYS = [
  "input",
  "textarea",
  "select",
  "[contenteditable]:not([contenteditable='false'])",
  ...[
    "textbox",
    "slider",
    "spinbutton",
    "combobox",
    "listbox",
    "menu",
    "tablist",
    "radiogroup",
  ].map((role) => `[role='${role}']`),
].join(", ");

const ownsKeys = (target: EventTarget | null) =>
  target instanceof Element && target.closest(OWNS_KEYS) !== null;

/** Where a key is about something else than the design: what is typed there, or a dialog in front of it. */
const OWNS_TEXT = [
  "input:not([type='range'], [type='checkbox'], [type='radio'], [type='file'])",
  "textarea",
  "[contenteditable]:not([contenteditable='false'])",
  "[role='textbox']",
  "[role='dialog']",
  "[role='alertdialog']",
].join(", ");

export const ownsText = (target: EventTarget | null) =>
  target instanceof Element && target.closest(OWNS_TEXT) !== null;

/** Buttons and links of the stage (zoom, …) are activated by Enter: it is theirs, not a shortcut. */
const ACTIVATED_BY_ENTER = "button, a[href], [role='button']";

const isPlainEnter = (event: KeyboardEvent) =>
  event.key === "Enter" && !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey;

/**
 * Runs the studio shortcut a key press stands for (undo/redo, delete, duplicate, raise/lower,
 * nudge, tool keys, Escape from a text to its group and then to nothing) and says whether it did, so the caller can
 * `preventDefault`. The key of a tool that is nothing but its options opens them. While read-only only the select tool
 * and the selection respond.
 */
export function useShortcutRunner(): (event: StudioKeyEvent) => boolean {
  const services = useStudio();
  const { open } = useStudioPanel();
  return useCallback(
    (event) => {
      const { editor } = services;
      if (event.key === "Escape" && !event.ctrlKey && !event.metaKey) {
        const { document, activeSurface, selectedId, groupSelected } = editor.store.getState();
        if (selectedId === null) return false;
        const element = document.surfaces[activeSurface]?.elements.find(
          (el) => el.id === selectedId,
        );
        // From a text of a group to the group, then to nothing.
        const inGroup = !groupSelected && groupIdOf(element) !== undefined;
        editor.select(inGroup ? selectedId : null, { group: true });
        return true;
      }
      const shortcut = event.altKey ? null : resolveShortcut(event);
      switch (shortcut?.action) {
        case "undo":
          editor.undo();
          return true;
        case "redo":
          editor.redo();
          return true;
        case "delete":
          return removeSelection(services);
        case "duplicate":
          return duplicateSelection(services);
        case "raise":
          return restackSelection(services, 1);
        case "lower":
          return restackSelection(services, -1);
        case "nudge":
          return nudgeSelection(services, shortcut.dx ?? 0, shortcut.dy ?? 0);
        case "tool": {
          const tool = shortcut.tool ?? "select";
          if (editor.store.getState().readOnly && tool !== "select") return false;
          editor.setTool(tool);
          if (isOptionsOnly(tool)) open("tool");
          return true;
        }
        default:
          return false;
      }
    },
    [services, open],
  );
}

/**
 * The studio's keyboard shortcuts, active while focus is inside `stageRef` (the stage) and not in
 * a control that uses the keys itself. One key press is one undo step. Enter opens the selected
 * text for inline editing (`useTextEditing`; the Layers list does the same for itself), only for
 * an editable text and never on a button or link, which Enter activates.
 */
export function useStudioShortcuts(stageRef: RefObject<HTMLElement | null>) {
  const run = useShortcutRunner();
  const { editor } = useStudio();
  const { start: editText } = useTextEditing();
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || ownsKeys(event.target)) return;
      if (isPlainEnter(event)) {
        const { selectedId } = editor.store.getState();
        const onButton =
          event.target instanceof Element && event.target.closest(ACTIVATED_BY_ENTER) !== null;
        // preventDefault: the Enter must not reach the field that opens, as a line break.
        if (!onButton && selectedId !== null && editText(selectedId)) event.preventDefault();
        return;
      }
      if (run(event)) event.preventDefault();
    };
    stage.addEventListener("keydown", onKeyDown);
    return () => stage.removeEventListener("keydown", onKeyDown);
  }, [stageRef, run, editor, editText]);
}

/**
 * Undo and redo from anywhere in the studio: the button just pressed, in the bar or in a panel, is what the customer
 * wants to take back.
 */
export function useHistoryShortcuts() {
  const { editor } = useStudio();
  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.defaultPrevented || event.altKey) return;
    const action = resolveShortcut(event)?.action;
    if (action !== "undo" && action !== "redo") return;
    if (ownsText(event.target)) return;
    event.preventDefault();
    editor[action]();
  });
  useEffect(() => {
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}
