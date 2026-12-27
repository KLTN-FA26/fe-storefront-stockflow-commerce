"use client";

import { useEffect } from "react";

import type { FontRegistry } from "../engine";
import {
  SAMPLE_PREVIEW_PROTOCOL,
  samplePreviewRequestSchema,
  type SamplePreviewAnswer,
  type SamplePreviewRequest,
} from "../schemas-sample-preview";
import { drawSample } from "./studio/draw-sample";

/**
 * Draws the samples the back office composes, for the page it stands hidden in (docs 12 §4.13): so a sample looks there
 * as it will to a customer. It listens to that page alone, and only where it is one of `origins`; it knows nothing and
 * keeps nothing.
 */
export function SamplePreview({
  origins,
  fonts,
}: {
  origins: readonly string[];
  fonts: FontRegistry;
}) {
  useEffect(() => {
    const { parent } = window;
    if (parent === window) return;
    let next: { request: SamplePreviewRequest; origin: string } | null = null;
    let isDrawing = false;
    let isOver = false;

    // One at a time; of those that come meanwhile only the last is still wanted.
    const draw = async () => {
      if (isDrawing) return;
      isDrawing = true;
      while (next && !isOver) {
        const { request, origin } = next;
        const { requestId } = request;
        next = null;
        const answer = await drawSample(request, fonts).then(
          (pictures): SamplePreviewAnswer => ({
            type: "sample-preview:drawn",
            requestId,
            pictures,
          }),
          (): SamplePreviewAnswer => ({ type: "sample-preview:failed", requestId }),
        );
        if (!isOver) parent.postMessage(answer, origin);
      }
      isDrawing = false;
    };

    const onMessage = ({ source, origin, data }: MessageEvent<unknown>) => {
      if (source !== parent || !origins.includes(origin)) return;
      const read = samplePreviewRequestSchema.safeParse(data);
      if (read.success) {
        next = { request: read.data, origin };
        void draw();
        return;
      }
      const asked = data as { type?: unknown; requestId?: unknown } | null;
      if (asked?.type !== "sample-preview:draw" || typeof asked.requestId !== "string") return;
      const { requestId } = asked;
      const answer: SamplePreviewAnswer = { type: "sample-preview:failed", requestId };
      parent.postMessage(answer, origin);
    };
    window.addEventListener("message", onMessage);
    const ready: SamplePreviewAnswer = {
      type: "sample-preview:ready",
      protocol: SAMPLE_PREVIEW_PROTOCOL,
    };
    // To whoever it stands in: it says no more than that the page is there.
    parent.postMessage(ready, "*");
    return () => {
      isOver = true;
      window.removeEventListener("message", onMessage);
    };
  }, [origins, fonts]);
  return null;
}
