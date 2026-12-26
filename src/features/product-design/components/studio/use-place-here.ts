"use client";

import { useState } from "react";

import type { DesignElement, SurfacePoint, ToolId } from "../../engine";
import { useStudio } from "./studio-context";
import { useStudioPanel } from "./studio-panel-context";
import { DEFAULT_PRESET, placeText, whyNoText } from "./text-actions";
import { useTextEditing } from "./text-editing";

/** What can be put on a place the customer points at; each is the tool of the rail that adds it. */
export type AddKind = Extract<ToolId, "text" | "image" | "shape">;

export const isAddKind = (tool: ToolId): tool is AddKind =>
  tool === "text" || tool === "image" || tool === "shape";

/**
 * Whether a press on `element` with `tool` in hand is for something new to lie over it: a picture that fills the face
 * and a label are there to be written on. The text tool on a text is for that text.
 */
export const addsOver = (tool: ToolId, element: DesignElement): boolean =>
  isAddKind(tool) && !(tool === "text" && element.type === "text");

/**
 * Puts something new where the customer pointed: a text is there at once, open for typing; for an image or a shape the
 * tool's options open, and what is picked there goes to the place (`EditorState.target`).
 */
export function usePlaceHere() {
  const services = useStudio();
  const { editor } = services;
  const { start: editText } = useTextEditing();
  const { active: panel, open } = useStudioPanel();
  const [refusal, setRefusal] = useState<string | null>(null);

  /** Keeps `point` of the active surface as the place; the last message is over. */
  const aim = (point: SurfacePoint) => {
    setRefusal(null);
    editor.setTarget(point);
  };
  const add = (kind: AddKind) => {
    if (kind === "text") {
      const id = placeText(services, DEFAULT_PRESET);
      if (id === null) setRefusal(whyNoText(services));
      else editText(id);
      return;
    }
    editor.setTool(kind);
    if (panel !== "tool") open("tool");
  };
  return {
    aim,
    add,
    /** Why nothing could be added there. */
    refusal,
  };
}
