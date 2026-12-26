import { shallow } from "zustand/shallow";
import { createStore, type StoreApi } from "zustand/vanilla";

import { groupIdOf } from "../document/groups";
import { DocumentHistory } from "../document/history";
import type { DesignDocument, Hex } from "../document/schema";
import type { SurfacePoint } from "../surfaces/types";
import type { CustomizationTemplate, PrintAreaCode } from "../template/schema";

export type ToolId =
  "select" | "sample" | "image" | "text" | "shape" | "brush" | "eraser" | "background";

export type EditorState = {
  document: DesignDocument;
  activeSurface: PrintAreaCode;
  /** An element of the active surface, or `null`. */
  selectedId: string | null;
  /** The selected text stands for the whole group it is in (docs 12 BR-28); only ever true while it is in one. */
  groupSelected: boolean;
  tool: ToolId;
  zoom: number;
  /**
   * Which frame of the print choice the stage shows when it shows one frame (owner decision 2026-12-21: a cup printed
   * on two sides is a "Mặt trước" / "Mặt sau" tab each): its index in the frames, 0 the front.
   */
  frameSide: number;
  /**
   * Where on the active surface the customer pointed for the next new element, until one is there; `null`: new
   * elements go to the middle of the open frame.
   */
  target: SurfacePoint | null;
  readOnly: boolean;
  brush: { sizeMm: number; color: Hex; opacity: number };
  eraser: { sizeMm: number };
  /** Bumped by every change to the document (command, undo, redo, replace); drives autosave and preflight. */
  revision: number;
  canUndo: boolean;
  canRedo: boolean;
};

export type EditorController = {
  store: StoreApi<EditorState>;
  /**
   * Run a document command. A command that returns the same document is not an edit: nothing is
   * recorded and nobody is told. Commands sharing a `gestureId` (one drag, one stroke) are one undo step; `fromStart`
   * gives the command the document that step began with, so that what it makes does not add up from one to the next.
   */
  apply(
    command: (doc: DesignDocument) => DesignDocument,
    opts?: { gestureId?: string; fromStart?: boolean },
  ): void;
  /**
   * Rewrite what follows from the document itself, which is no edit: the colours read in its images, the one ink it is
   * printed in. No undo step, and what was undone can still be redone; the change is saved and told like any other.
   * Nothing while read-only.
   */
  derive(command: (doc: DesignDocument) => DesignDocument): void;
  undo(): void;
  redo(): void;
  /** With `group`, the whole group the element is in; an element of no group is selected alone. */
  select(id: string | null, options?: { group?: boolean }): void;
  setTool(tool: ToolId): void;
  /** Ignored for a code the template has no print area for. Drops the selection. */
  setActiveSurface(code: PrintAreaCode): void;
  setZoom(zoom: number): void;
  /** Ignored for a negative or fractional index; the selection stays (it may be what the stage turns to). */
  setFrameSide(index: number): void;
  /** Ignored while read-only. Selecting an element, another surface and a tool that adds nothing drop it. */
  setTarget(point: SurfacePoint | null): void;
  /** While read-only, commands, undo and redo do nothing; `replaceDocument` still loads. */
  setReadOnly(readOnly: boolean): void;
  setBrush(patch: Partial<EditorState["brush"]>): void;
  setEraser(patch: Partial<EditorState["eraser"]>): void;
  /** Load another document (a saved version, a conflict reload): history is cleared, every surface is reported changed. */
  replaceDocument(doc: DesignDocument): void;
  /** `changed` lists the template's print areas whose content changed; returns the unsubscribe. */
  onDocumentChange(listener: (doc: DesignDocument, changed: PrintAreaCode[]) => void): () => void;
  newId(): string;
};

export const MIN_ZOOM = 0.25;
export const MAX_ZOOM = 8;

const DEFAULT_BRUSH: EditorState["brush"] = { sizeMm: 2, color: "#000000", opacity: 1 };
const DEFAULT_ERASER: EditorState["eraser"] = { sizeMm: 5 };
/** The tools that put new elements on a surface. */
const ADDING_TOOLS: readonly ToolId[] = ["image", "text", "shape"];

export function createEditor(opts: {
  template: CustomizationTemplate;
  document: DesignDocument;
  newId?: () => string;
}): EditorController {
  const { template } = opts;
  const codes = template.printAreas.map((area) => area.code);
  const [firstSurface] = codes;
  if (firstSurface === undefined) throw new Error("A template needs at least one print area");

  const history = new DocumentHistory();
  const listeners = new Set<(doc: DesignDocument, changed: PrintAreaCode[]) => void>();

  const store = createStore<EditorState>(() => ({
    document: opts.document,
    activeSurface: firstSurface,
    selectedId: null,
    groupSelected: false,
    tool: "select",
    zoom: 1,
    frameSide: 0,
    target: null,
    readOnly: false,
    brush: DEFAULT_BRUSH,
    eraser: DEFAULT_ERASER,
    revision: 0,
    canUndo: false,
    canRedo: false,
  }));

  /** Undo and redo are offered only while they would do something, which excludes read-only. */
  const historyFlags = (readOnly: boolean) => ({
    canUndo: !readOnly && history.canUndo,
    canRedo: !readOnly && history.canRedo,
  });

  const changedSurfaces = (before: DesignDocument, after: DesignDocument) =>
    codes.filter((code) => before.surfaces[code] !== after.surfaces[code]);

  /** `id` selected on the active surface, if it is there; its group only while it is in one. */
  const selectionOn = (
    doc: DesignDocument,
    activeSurface: PrintAreaCode,
    id: string | null,
    group: boolean,
  ) => {
    const element = doc.surfaces[activeSurface]?.elements.find((el) => el.id === id);
    return {
      selectedId: element?.id ?? null,
      groupSelected: group && groupIdOf(element) !== undefined,
    };
  };

  /** Store the new document, then tell the listeners, so they can read a consistent state. */
  const commit = (doc: DesignDocument, changed: PrintAreaCode[]) => {
    const state = store.getState();
    store.setState({
      document: doc,
      ...selectionOn(doc, state.activeSurface, state.selectedId, state.groupSelected),
      revision: state.revision + 1,
      ...historyFlags(state.readOnly),
    });
    for (const listener of [...listeners]) listener(doc, changed);
  };

  const travel = (step: (current: DesignDocument) => DesignDocument | null) => {
    const { document: current, readOnly } = store.getState();
    if (readOnly) return;
    const target = step(current);
    if (target) commit(target, changedSurfaces(current, target));
  };

  return {
    store,

    apply(command, applyOpts) {
      const { document: before, readOnly } = store.getState();
      if (readOnly) return;
      const start = applyOpts?.fromStart ? history.startOf(applyOpts.gestureId) : undefined;
      const after = command(start ?? before);
      if (after === before) return;
      history.record(before, applyOpts?.gestureId);
      commit(after, changedSurfaces(before, after));
    },

    derive(command) {
      const { document: before, readOnly } = store.getState();
      if (readOnly) return;
      const after = command(before);
      if (after !== before) commit(after, changedSurfaces(before, after));
    },

    undo: () => travel((current) => history.undo(current)),
    redo: () => travel((current) => history.redo(current)),

    select(id, options) {
      const state = store.getState();
      const { groupSelected } = selectionOn(
        state.document,
        state.activeSurface,
        id,
        options?.group ?? false,
      );
      if (state.selectedId !== id || state.groupSelected !== groupSelected)
        store.setState({ selectedId: id, groupSelected });
      if (id !== null && state.target) store.setState({ target: null });
    },

    setTool(tool) {
      const { tool: current, target } = store.getState();
      if (current !== tool) store.setState({ tool });
      if (target && !ADDING_TOOLS.includes(tool)) store.setState({ target: null });
    },

    setActiveSurface(code) {
      if (!codes.includes(code) || store.getState().activeSurface === code) return;
      store.setState({
        activeSurface: code,
        selectedId: null,
        groupSelected: false,
        target: null,
      });
    },

    setZoom(zoom) {
      if (Number.isNaN(zoom)) return;
      const clamped = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
      if (store.getState().zoom !== clamped) store.setState({ zoom: clamped });
    },

    setFrameSide(index) {
      if (!Number.isInteger(index) || index < 0 || store.getState().frameSide === index) return;
      store.setState({ frameSide: index });
    },

    setTarget(point) {
      const { target, readOnly } = store.getState();
      if (readOnly || (target?.u === point?.u && target?.v === point?.v)) return;
      store.setState({ target: point });
    },

    setReadOnly(readOnly) {
      if (store.getState().readOnly === readOnly) return;
      store.setState({ readOnly, target: null, ...historyFlags(readOnly) });
    },

    setBrush(patch) {
      const current = store.getState().brush;
      const brush = { ...current, ...patch };
      if (!shallow(current, brush)) store.setState({ brush });
    },

    setEraser(patch) {
      const current = store.getState().eraser;
      const eraser = { ...current, ...patch };
      if (!shallow(current, eraser)) store.setState({ eraser });
    },

    replaceDocument(doc) {
      history.clear();
      commit(doc, [...codes]);
    },

    onDocumentChange(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    newId: opts.newId ?? (() => crypto.randomUUID()),
  };
}
