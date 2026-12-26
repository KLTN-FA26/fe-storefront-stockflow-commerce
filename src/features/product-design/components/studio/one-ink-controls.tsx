"use client";

import { Contrast } from "lucide-react";

import { Button } from "@/components/ui/button";

import { INK_AMOUNT, isDarkStock, type ImageElement } from "../../engine";
import { ONE_INK_LABELS as L } from "../../ink-labels";
import { BAR_HIT, BarSwitch } from "./bar-controls";
import { BarGroup } from "./bar-overflow";
import { ColorPopover } from "./bar-popovers";
import { printInColour, printInOneInk, setOneInk } from "./one-ink-actions";
import { OneInkFailureInBar } from "./one-ink-failure";
import type { Selection } from "./selection";
import { SliderField } from "./slider-field";
import { useDesignOneInk, useEditorState, useStudio } from "./studio-context";

type Target = Selection & { element: ImageElement };

/**
 * "1 màu" on an image: printed in one ink, with how much of the picture is inked ("Độ đậm"), which side of it is
 * ("Đảo màu") and which ink. Switched off, the image has its own colours again. While the whole design is in one ink
 * there is no switch here, and its ink is the design's or, where white paper is there to be left bare, none.
 */
export function OneInkControls({ target }: { target: Target }) {
  const services = useStudio();
  const whole = useDesignOneInk();
  const readOnly = useEditorState((s) => s.readOnly);
  const { oneInk, locked } = target.element;
  const off = locked || readOnly;

  const amount = (inline: boolean) =>
    oneInk ? (
      <SliderField
        inline={inline}
        label={L.amount}
        value={oneInk.amount}
        min={INK_AMOUNT.min}
        max={INK_AMOUNT.max}
        disabled={off}
        onChange={(next, session) => setOneInk(services, target, { amount: next }, session)}
      />
    ) : null;
  const rest = oneInk ? (
    <>
      <Button
        type="button"
        variant="outline"
        aria-pressed={oneInk.inverse}
        onClick={() => setOneInk(services, target, { inverse: !oneInk.inverse })}
        className={`aria-pressed:bg-bg-muted h-9 shrink-0 rounded-[var(--r-md)] px-2.5 ${BAR_HIT}`}
      >
        <Contrast aria-hidden className="size-4" />
        {L.inverse}
      </Button>
      {whole && !whole.whiteStock ? null : (
        <ColorPopover
          label={L.ink}
          value={oneInk.color}
          warnOnKraft={isDarkStock(services.template)}
          disabled={off}
          onChange={(color) => setOneInk(services, target, { color })}
        />
      )}
    </>
  ) : null;

  return (
    <>
      {whole ? null : (
        // The last of the bar to go into "Thêm": without it nobody would know a picture can print in one ink.
        <BarGroup id="one-ink" rank={0} disabled={locked} ruled={!oneInk}>
          <BarSwitch
            label={L.one}
            checked={oneInk !== undefined}
            disabled={off}
            onChange={(on) =>
              on ? printInOneInk(services, target) : printInColour(services, target)
            }
          />
        </BarGroup>
      )}
      {oneInk ? (
        <BarGroup
          id="one-ink-tone"
          rank={1}
          disabled={locked}
          ruled
          more={
            <div className="flex w-full flex-col gap-2">
              {amount(false)}
              <div className="flex flex-wrap items-center gap-2">{rest}</div>
            </div>
          }
        >
          {amount(true)}
          {rest}
        </BarGroup>
      ) : null}
      <OneInkFailureInBar element={target.element} />
    </>
  );
}
