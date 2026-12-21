"use client";

import { Layers } from "lucide-react";

import { Alert } from "@/components/shared";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

import { IMAGE_TONES, type ImageElement } from "../../engine/document/schema";
import { useImageAnalysis } from "../../image-analysis-queries";
import { IMAGE_PRINT_LABELS as L } from "../../ink-labels";
import { BarPopover } from "./bar-popovers";
import type { useInkList } from "./use-ink-list";

/**
 * "Cách in ảnh" (SF-3, FE-02 §A4): a v2 document's image declares how it prints - solid inks (`flat`), a photo whose
 * tones blend (`continuous`, only a PHOTO method takes it) or `unsure` - and which inks of the list it uses. The server
 * checks both and counts a continuous image as four process colours on a process method.
 */
export function ImagePrintFields({
  designId,
  element,
  list,
  disabled,
  onChange,
}: {
  designId: string;
  element: ImageElement;
  list: ReturnType<typeof useInkList>;
  disabled: boolean;
  onChange: (changes: Pick<ImageElement, "tone" | "inks">) => void;
}) {
  const tone = element.tone ?? "unsure";
  // While the server reads the image the button carries a small dot; nothing waits on it.
  const reading = useImageAnalysis(designId, element.assetId);
  const chosen = new Set(element.inks ?? []);
  const photoRefused =
    tone === "continuous" && list.option !== undefined && list.option.toneMode !== "PHOTO";
  return (
    <BarPopover
      label={L.button}
      icon={Layers}
      text={L.button}
      disabled={disabled}
      face={
        reading.isFetching ? (
          <span
            title={L.detecting}
            aria-hidden
            className="bg-accent size-1.5 animate-pulse rounded-full motion-reduce:animate-none"
          />
        ) : null
      }
      // Khung đã gồm phần đệm: nội dung co theo khung, không đặt rộng cố định (chú thích dài sẽ tràn ra ngoài).
      className="w-80"
    >
      <div className="flex min-w-0 flex-col gap-3">
        <DetectedLine reading={reading} />
        <fieldset className="flex flex-col gap-2">
          <legend className="text-ink-secondary mb-1 text-xs">{L.tone}</legend>
          <RadioGroup
            aria-label={L.tone}
            value={tone}
            onValueChange={(next) => {
              const picked = IMAGE_TONES.find((candidate) => candidate === next);
              if (picked) onChange({ tone: picked, inks: [...chosen] });
            }}
          >
            {IMAGE_TONES.map((candidate) => (
              <Label
                key={candidate}
                className="flex min-h-11 items-center gap-2 text-sm font-normal"
              >
                <RadioGroupItem value={candidate} />
                {L.tones[candidate]}
              </Label>
            ))}
          </RadioGroup>
        </fieldset>
        {photoRefused ? <Alert tone="warning">{L.photoNotAllowed}</Alert> : null}
        <fieldset className="flex flex-col gap-1">
          <legend className="text-ink-secondary mb-1 text-xs">{L.inks}</legend>
          {list.inks.length === 0 ? <p className="text-ink-secondary text-xs">{L.noInks}</p> : null}
          {list.inks.map((ink) => (
            <Label key={ink.hex} className="flex min-h-11 items-center gap-2 text-sm font-normal">
              <Checkbox
                checked={chosen.has(ink.hex)}
                onCheckedChange={(on) => {
                  const next = new Set(chosen);
                  if (on === true) next.add(ink.hex);
                  else next.delete(ink.hex);
                  onChange({
                    tone,
                    inks: list.inks.map((i) => i.hex).filter((hex) => next.has(hex)),
                  });
                }}
              />
              <span
                aria-hidden
                className="border-border-strong size-4 rounded-full border"
                style={{ backgroundColor: ink.hex }}
              />
              {ink.name ? `${ink.name} (${ink.hex})` : ink.hex}
            </Label>
          ))}
        </fieldset>
      </div>
    </BarPopover>
  );
}

/** What the server read of the image (studio prefill of inks), or nothing when it could not tell. */
function DetectedLine({ reading }: { reading: ReturnType<typeof useImageAnalysis> }) {
  const { data, isPending, isError } = reading;
  if (isError) return null;
  if (isPending) return <p className="text-ink-secondary text-xs">{L.detecting}</p>;
  if (data.outcome !== "ANALYSED" || data.tone === "UNSURE") return null;
  return (
    <div className="space-y-0.5">
      <p className="text-ink-primary text-sm font-medium">
        {data.tone === "CONTINUOUS"
          ? L.detectedContinuous
          : L.detected(data.dominantColours.length)}
      </p>
      <p className="text-ink-secondary text-xs">{L.detectedHint}</p>
    </div>
  );
}
