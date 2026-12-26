"use client";

import { useId, useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

import { isBlank } from "../../samples/same-design";
import type { Sample } from "../../samples/samples";
import { SampleTile, WIDE_FRONT } from "./sample-gallery";
import { useOfferedSamples, useSampleActions, useSamplesStore } from "./samples-context";
import { useEditorState, useStudio } from "./studio-context";
import { useStudioPanel } from "./studio-panel-context";
import { useSampleLook } from "./use-sample-look";

/** Nothing on any face, no tool in hand and no panel open: the customer has not begun. */
function useNotBegun(): boolean {
  const { active: panel } = useStudioPanel();
  const isFree = useEditorState(
    ({ document: doc, readOnly, tool, target }) =>
      !readOnly && tool === "select" && target === null && isBlank(doc),
  );
  return isFree && panel === null;
}

/**
 * On an empty sheet: a design in three steps, the first of them there to be taken. It is gone as soon as the
 * customer does anything, and for the rest of the visit when they would rather draw themselves (`onDismiss`).
 */
export function StartGuide({ onDismiss }: { onDismiss: () => void }) {
  const samples = useOfferedSamples();
  const isWaiting = useNotBegun();
  const [isDismissed, setDismissed] = useState(false);
  if (isDismissed || !isWaiting || samples.length === 0) return null;
  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-3">
      <GuideCard
        samples={samples}
        onDismiss={() => {
          setDismissed(true);
          onDismiss();
        }}
      />
    </div>
  );
}

function GuideCard({ samples, onDismiss }: { samples: readonly Sample[]; onDismiss: () => void }) {
  const id = useId();
  const { editor } = useStudio();
  const { open } = useStudioPanel();
  const store = useSamplesStore();
  const { lay } = useSampleActions();
  // The name of the shop is the next step, and the first thing in the panel.
  const openSamples = () => {
    store.setState({ asksName: true });
    editor.setTool("sample");
    open("tool");
  };
  return (
    <section
      aria-labelledby={id}
      className="bg-bg-surface border-border-default pointer-events-auto max-h-full w-full max-w-md overflow-y-auto rounded-[var(--r-lg)] border p-[var(--card-pad)] shadow-[var(--sh-md)]"
    >
      <h2 id={id} className="text-ink-primary text-lg font-semibold">
        Thiết kế trong 3 bước
      </h2>
      <ol className="mt-2 flex flex-col gap-4">
        <Step
          number={1}
          isNext
          title="Chọn một mẫu"
          action={
            <Button
              type="button"
              variant="ghost"
              className="text-accent -mr-2 h-11 rounded-[var(--r-md)] px-2"
              onClick={openSamples}
            >
              Xem tất cả
            </Button>
          }
        >
          <FirstSamples
            samples={samples}
            onPick={(sample) => {
              openSamples();
              void lay(sample);
            }}
          />
        </Step>
        <Step number={2} title="Gõ tên quán, thêm logo" />
        <Step number={3} title="Xoay xem 3D, rồi gửi duyệt" />
      </ol>
      <Button
        type="button"
        variant="outline"
        className="mt-4 h-11 rounded-[var(--r-md)]"
        onClick={onDismiss}
      >
        Tự vẽ từ đầu
      </Button>
    </section>
  );
}

function Step({
  number,
  title,
  isNext = false,
  action,
  children,
}: {
  number: number;
  title: string;
  isNext?: boolean;
  action?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <li>
      <div className="flex items-center gap-2.5">
        <span
          aria-hidden
          className={cn(
            "grid size-6 shrink-0 place-items-center rounded-full text-xs font-semibold tabular-nums",
            isNext ? "bg-accent text-ink-inverse" : "bg-bg-muted text-ink-secondary",
          )}
        >
          {number}
        </span>
        <span
          className={cn("flex-1", isNext ? "text-ink-primary font-medium" : "text-ink-secondary")}
        >
          {title}
        </span>
        {action}
      </div>
      {children}
    </li>
  );
}

/** The samples that fit the product best, with the customer's words where they have given them before. */
function FirstSamples({
  samples,
  onPick,
}: {
  samples: readonly Sample[];
  onPick: (sample: Sample) => void;
}) {
  const shown = useSampleLook();
  if (!shown) return null;
  const isWide = shown.ratio > WIDE_FRONT;
  return (
    <ul className={cn("grid gap-2", isWide ? "grid-cols-2" : "grid-cols-3")}>
      {samples.slice(0, isWide ? 2 : 3).map((sample) => (
        <li key={sample.id}>
          <SampleTile sample={sample} {...shown} onPick={onPick} />
        </li>
      ))}
    </ul>
  );
}
