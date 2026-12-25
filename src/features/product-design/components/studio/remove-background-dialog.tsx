"use client";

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
import { Skeleton } from "@/components/ui/skeleton";

import { MAX_STRENGTH, MIN_STRENGTH, type ImageElement, type PrintAreaCode } from "../../engine";
import { REMOVE_BACKGROUND_LABELS as L } from "../../remove-background-labels";
import { CutoutPreview } from "./cutout-preview";
import { CutoutSwitch } from "./cutout-switch";
import { SliderField } from "./slider-field";
import { useCutout } from "./use-cutout";

/** From this share of the image, enclosed ground or a shadow is worth asking about (below it is noise). */
const WORTH_ASKING = 0.0005;

/**
 * "Xóa nền ảnh" (docs 12 BR-29): shows the image without its plain ground before anything changes. The strength starts
 * at what the image's own border asks for; a switch appears only when there is a shadow, or ground the subject encloses.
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
  const cutout = useCutout(code, element);
  const { source, ground, preview, inside, takeShadow, applying, error } = cutout;
  const nothingLeft = preview?.painted === 0;
  const hasInside = inside || (preview?.enclosed ?? 0) > WORTH_ASKING;
  const hasShadow = !takeShadow || (preview?.shadow ?? 0) > WORTH_ASKING;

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
            {hasShadow ? (
              <CutoutSwitch
                label={L.shadow}
                hint={L.shadowHint}
                checked={takeShadow}
                disabled={applying}
                onChange={cutout.setShadow}
              />
            ) : null}
            {hasInside ? (
              <CutoutSwitch
                label={L.inside}
                hint={L.insideHint}
                checked={inside}
                disabled={applying}
                onChange={cutout.setInside}
              />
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
