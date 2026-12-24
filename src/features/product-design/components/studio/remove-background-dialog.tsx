"use client";

import { useId } from "react";

import { Alert } from "@/components/shared";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";

import { MAX_STRENGTH, MIN_STRENGTH, type ImageElement, type PrintAreaCode } from "../../engine";
import { REMOVE_BACKGROUND_LABELS as L } from "../../remove-background-labels";
import { CutoutPreview } from "./cutout-preview";
import { SliderField } from "./slider-field";
import { useCutout } from "./use-cutout";

/** From this share of the image, ground enclosed by the subject is worth asking about (below it is noise). */
const ENCLOSED_SHARE = 0.0005;

/**
 * "Xóa nền ảnh" (docs 12 BR-29): shows the image without its plain ground before anything changes. The strength starts
 * at what the image's own border asks for; the switch appears only when the subject encloses some of the ground.
 */
export function RemoveBackgroundDialog({
  code,
  element,
  onClose,
}: {
  code: PrintAreaCode;
  element: ImageElement;
  onClose: () => void;
}) {
  const insideId = useId();
  const cutout = useCutout(code, element);
  const { source, ground, preview, inside, applying, error } = cutout;
  const nothingLeft = preview?.painted === 0;
  const hasInside = inside || (preview?.enclosed ?? 0) > ENCLOSED_SHARE;

  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent className="bg-bg-surface text-ink-primary max-h-[90dvh] overflow-y-auto rounded-[var(--r-xl)] sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{L.title}</DialogTitle>
          <DialogDescription>{L.description}</DialogDescription>
        </DialogHeader>
        {source.isError && !source.isFetching ? (
          <div className="flex flex-col items-start gap-3">
            <Alert tone="danger">{L.unreadable}</Alert>
            <Button
              type="button"
              variant="outline"
              className="min-h-11 rounded-[var(--r-md)] px-4"
              onClick={() => void source.refetch()}
            >
              {L.retry}
            </Button>
          </div>
        ) : !ground ? (
          <div role="status">
            <span className="sr-only">{L.reading}</span>
            <Skeleton className="h-72 w-full rounded-[var(--r-md)]" />
          </div>
        ) : null}
        {ground?.kind === "none" ? <Alert tone="warning">{L.noGround}</Alert> : null}
        {ground?.kind === "transparent" ? <Alert tone="info">{L.transparent}</Alert> : null}
        {preview ? (
          <>
            <CutoutPreview image={preview.image} />
            <div>
              <SliderField
                label={L.strength}
                value={cutout.strength}
                min={MIN_STRENGTH}
                max={MAX_STRENGTH}
                unit=""
                disabled={applying}
                onChange={cutout.setStrength}
              />
              <p className="text-ink-tertiary text-xs">{L.strengthHint}</p>
            </div>
            {hasInside ? (
              <Label
                htmlFor={insideId}
                className="flex min-h-11 cursor-pointer items-center justify-between gap-3 font-normal"
              >
                <span className="flex flex-col gap-0.5">
                  <span className="text-sm">{L.inside}</span>
                  <span className="text-ink-tertiary text-xs">{L.insideHint}</span>
                </span>
                <Switch
                  id={insideId}
                  checked={inside}
                  disabled={applying}
                  onCheckedChange={cutout.setInside}
                />
              </Label>
            ) : null}
            {nothingLeft ? <Alert tone="warning">{L.nothingLeft}</Alert> : null}
          </>
        ) : null}
        {error ? <Alert tone="danger">{error}</Alert> : null}
        <DialogFooter className="border-border-default bg-bg-subtle">
          <Button
            type="button"
            variant="outline"
            className="min-h-11 rounded-[var(--r-md)] px-4"
            onClick={onClose}
          >
            {L.cancel}
          </Button>
          <Button
            type="button"
            className="min-h-11 rounded-[var(--r-md)] px-4"
            disabled={!preview || nothingLeft || applying}
            onClick={async () => {
              if (await cutout.apply()) onClose();
            }}
          >
            {applying ? L.applying : L.apply}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
