"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react";

import type { ToolId } from "../../engine";
import { useEditorState, useStudio } from "./studio-context";
import { isOptionsOnly } from "./studio-tools";

/** The part of the panel that scrolls. It takes the focus itself, so the keyboard can go on there. */
export const PANEL_BODY = "panel-body";

/** What the panel beside the rail can show: a tool's options, or one of the lists. */
export type StudioPanelId = "tool" | "layers" | "check" | "history";

export type StudioPanelApi = {
  /** The panel that is open, `null` while it is closed. */
  active: StudioPanelId | null;
  /** The tool whose options "tool" shows. */
  tool: ToolId;
  /**
   * Opens `id`. `opener`, a control outside the rail (the header's check chip), gets the focus
   * back when the panel closes; without it, the rail item does.
   */
  open(id: StudioPanelId, opener?: HTMLElement | null): void;
  /** Opens `id`, or closes the panel when `id` is the one that is open (a rail item). */
  toggle(id: StudioPanelId): void;
  close(): void;
};

type PanelContext = {
  api: StudioPanelApi;
  railRef: RefObject<HTMLDivElement | null>;
  openerRef: RefObject<HTMLElement | null>;
};

const Context = createContext<PanelContext | null>(null);

/** Their options are about the pointer itself, and are gone with it. */
const IN_HAND: readonly ToolId[] = ["brush", "eraser"];

/**
 * The tool in hand, or the one that has just been. Whatever adds something hands the pointer back to Chọn, which has no
 * options of its own: the panel stays on where the customer added that from, so that they can go on.
 */
function useToolOfPanel(): ToolId {
  const tool = useEditorState((s) => s.tool);
  const [shown, setShown] = useState(tool);
  if (tool !== shown && (tool !== "select" || IN_HAND.includes(shown))) setShown(tool);
  return shown;
}

/** Holds which panel is open; mounted above the header and the rail, so both can open a panel. */
export function StudioPanelProvider({ children }: { children: ReactNode }) {
  const { editor } = useStudio();
  const [active, setActive] = useState<StudioPanelId | null>(null);
  const tool = useToolOfPanel();
  const railRef = useRef<HTMLDivElement | null>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const show = useCallback(
    (id: StudioPanelId | null) => {
      setActive(id);
      if (id !== "tool" && isOptionsOnly(editor.store.getState().tool)) editor.setTool("select");
    },
    [editor],
  );
  const open = useCallback(
    (id: StudioPanelId, opener?: HTMLElement | null) => {
      openerRef.current = opener ?? null;
      show(id);
    },
    [show],
  );
  const toggle = useCallback(
    (id: StudioPanelId) => {
      openerRef.current = null;
      show(active === id ? null : id);
    },
    [active, show],
  );
  const close = useCallback(() => show(null), [show]);
  const value = useMemo(
    () => ({ api: { active, tool, open, toggle, close }, railRef, openerRef }),
    [active, tool, open, toggle, close],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

function useContextValue(): PanelContext {
  const value = useContext(Context);
  if (!value) throw new Error("useStudioPanel needs a StudioPanelProvider above it");
  return value;
}

export const useStudioPanel = (): StudioPanelApi => useContextValue().api;

/** The rail's element, which the panel returns focus to when it closes. */
export const useRailRef = (): RefObject<HTMLDivElement | null> => useContextValue().railRef;

/** The control outside the rail that opened the panel (`open(id, opener)`), if one did. */
export const usePanelOpener = (): RefObject<HTMLElement | null> => useContextValue().openerRef;

/** Controls that use Esc themselves (leaving a field, closing a list): it is theirs, not ours. */
const OWNS_ESCAPE =
  "input, textarea, select, [contenteditable]:not([contenteditable='false']), [role='combobox'], [role='textbox'], [role='spinbutton']";

/**
 * `Esc` closes the open panel, unless a field or a popup of its own took the key. Answers whether
 * it closed it, so the caller can put focus back.
 */
export function useEscapeClose(): (event: KeyboardEvent<HTMLElement>) => boolean {
  const { active, close } = useStudioPanel();
  return (event) => {
    if (event.key !== "Escape" || event.defaultPrevented || active === null) return false;
    if (event.target instanceof Element && event.target.closest(OWNS_ESCAPE)) return false;
    event.preventDefault();
    close();
    return true;
  };
}
