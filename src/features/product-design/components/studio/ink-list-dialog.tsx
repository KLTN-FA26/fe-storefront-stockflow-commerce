"use client";

import { Trash2 } from "lucide-react";

import { Alert } from "@/components/shared";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

import { normalizeInks } from "../../engine/document/inks";
import type { DesignDocument, Ink } from "../../engine/document/schema";
import { MAX_INK_NAME, MAX_INK_REF } from "../../engine/document/schema";
import { INK_LABELS as L } from "../../ink-labels";
import { InkMode } from "./ink-mode";
import { StudioIconButton } from "./studio-icon-button";
import { useStudio } from "./studio-context";
import type { InkList } from "./use-ink-list";

/** The document with the ink `hex` changed by `patch` (or removed when `patch` is null), the list filled in first. */
function withInk(doc: DesignDocument, hex: string, patch: Partial<Ink> | null): DesignDocument {
  const saved = normalizeInks(doc);
  if (!saved.print) return doc;
  const inks = saved.print.inks.flatMap((ink) => {
    if (ink.hex !== hex) return [ink];
    return patch === null ? [] : [{ ...ink, ...patch }];
  });
  return { ...saved, print: { ...saved.print, inks } };
}

/**
 * "Mực in" (SF-3, FE-02 §A4): the ink list of the design - each ink's name and the reference to match, whether it is
 * white, a spot or a special ink (special only when the method takes one, spot not on a process-only method) - the
 * white underbase (only when the method lays one) and the colour count. An ink still used cannot be removed. Each change
 * is one undo step.
 */
export function InkListDialog({
  open,
  onOpenChange,
  list,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  list: InkList;
}) {
  const { editor, readOnly } = useStudio();
  const { print, option, count, over, used, inks } = list;
  // Typing a name or a reference is one undo step per field, not one per key.
  const edit = (hex: string, patch: Partial<Ink> | null, gestureId?: string) =>
    editor.apply((doc) => withInk(doc, hex, patch), gestureId ? { gestureId } : undefined);
  const setUnderbase = (on: boolean) =>
    editor.apply((doc) => {
      const saved = normalizeInks(doc);
      return saved.print ? { ...saved, print: { ...saved.print, underbase: on } } : doc;
    });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-bg-surface text-ink-primary max-h-[90dvh] overflow-y-auto rounded-[var(--r-xl)] sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{L.title}</DialogTitle>
          <DialogDescription>{L.description}</DialogDescription>
        </DialogHeader>
        <InkMode />
        {count ? (
          <p className="text-ink-primary text-sm font-semibold">
            {L.count(count.colours, count.limit)} · {L.plates(count.plates)}
          </p>
        ) : null}
        {over ? (
          <Alert tone={option?.overLimitPolicy === "REVIEW" ? "warning" : "danger"}>
            {option?.overLimitPolicy === "REVIEW" ? L.overReview : L.overBlock}
          </Alert>
        ) : null}
        {print && option?.whiteUnderbase ? (
          <div className="flex items-center justify-between gap-3">
            <Label htmlFor="ink-underbase" className="text-sm">
              {L.underbase}
            </Label>
            <Switch
              id="ink-underbase"
              checked={print.underbase}
              disabled={readOnly}
              onCheckedChange={setUnderbase}
            />
          </div>
        ) : null}
        {inks.length === 0 ? <p className="text-ink-secondary text-sm">{L.empty}</p> : null}
        <ul className="flex flex-col gap-3">
          {inks.map((ink) => (
            <li
              key={ink.hex}
              className="border-border-default flex flex-col gap-2 rounded-[var(--r-md)] border p-3"
            >
              <div className="flex items-center gap-2">
                <span
                  aria-hidden
                  className="border-border-strong size-6 shrink-0 rounded-full border"
                  style={{ backgroundColor: ink.hex }}
                />
                <span className="font-mono text-sm">{ink.hex}</span>
                <StudioIconButton
                  label={L.remove(ink.hex)}
                  disabled={readOnly || used.has(ink.hex)}
                  title={used.has(ink.hex) ? L.inUse : undefined}
                  onClick={() => edit(ink.hex, null)}
                  className="ml-auto"
                >
                  <Trash2 aria-hidden />
                </StudioIconButton>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <Input
                  className="min-h-11"
                  aria-label={L.name(ink.hex)}
                  placeholder={L.namePlaceholder}
                  maxLength={MAX_INK_NAME}
                  value={ink.name ?? ""}
                  disabled={readOnly}
                  onChange={(event) =>
                    edit(ink.hex, { name: event.target.value || undefined }, `ink-name-${ink.hex}`)
                  }
                />
                <Input
                  className="min-h-11"
                  aria-label={L.ref(ink.hex)}
                  placeholder={L.refPlaceholder}
                  maxLength={MAX_INK_REF}
                  value={ink.ref ?? ""}
                  disabled={readOnly}
                  onChange={(event) =>
                    edit(ink.hex, { ref: event.target.value || undefined }, `ink-ref-${ink.hex}`)
                  }
                />
              </div>
              <div className="flex flex-wrap gap-4">
                <InkFlag
                  label={L.white}
                  checked={ink.white === true}
                  disabled={readOnly || option?.whiteInk === false}
                  onChange={(white) => edit(ink.hex, { white })}
                />
                <InkFlag
                  label={L.spot}
                  checked={ink.spot === true}
                  disabled={readOnly || option?.inkMode === "PROCESS"}
                  onChange={(spot) => edit(ink.hex, { spot })}
                />
                {option?.specialInks ? (
                  <InkFlag
                    label={L.special}
                    checked={ink.special === true}
                    disabled={readOnly}
                    onChange={(special) => edit(ink.hex, { special })}
                  />
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}

function InkFlag({
  label,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  checked: boolean;
  disabled: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <Label className="flex min-h-11 items-center gap-2 text-sm font-normal">
      <Checkbox
        checked={checked}
        disabled={disabled}
        onCheckedChange={(next) => onChange(next === true)}
      />
      {label}
    </Label>
  );
}
