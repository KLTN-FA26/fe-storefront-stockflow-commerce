"use client";

import { useState } from "react";

import { Alert } from "@/components/shared";

import { TOO_MANY_DRAWINGS } from "./add-drawing";
import { ArtworkGallery } from "./artwork-gallery";
import { placeShape } from "./shape-actions";
import { useEditorState, useStudio } from "./studio-context";
import { TargetNote } from "./target-note";
import type { ArtworkChoice } from "./use-artwork-library";

const MESSAGES = {
  full: "Mặt này đã đủ số phần tử tối đa, hãy xóa bớt để thêm hình.",
  "too-large": TOO_MANY_DRAWINGS,
} as const;

/** The Hình tool's options: the elements of the design library; a click adds one to the open print frame. */
export function ShapeToolPanel() {
  const services = useStudio();
  const readOnly = useEditorState((s) => s.readOnly);
  const [message, setMessage] = useState<string | null>(null);
  const pick = (choice: ArtworkChoice) => {
    const result = placeShape(services, choice);
    setMessage(result === "ok" ? null : MESSAGES[result]);
  };
  return (
    <div className="flex flex-col gap-4">
      <TargetNote what="Hình" />
      {message ? (
        <div role="alert">
          <Alert tone="warning">{message}</Alert>
        </div>
      ) : null}
      <ArtworkGallery kind="ELEMENT" onPick={pick} disabled={readOnly} />
    </div>
  );
}
