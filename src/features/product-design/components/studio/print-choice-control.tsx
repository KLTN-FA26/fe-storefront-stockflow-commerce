"use client";

import { Printer } from "lucide-react";
import { useState } from "react";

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

import { allowedActions } from "../../lifecycle";
import { optionKey, PRINT_CHOICE_LABELS as L, printChoiceText } from "../../print-labels";
import { optionOf, type PrintOption } from "../../print-option-schema";
import { PrintOptionCards } from "../print-option-cards";
import { useEditorState, useStudio } from "./studio-context";
import { useChangePrintChoice } from "./use-change-print-choice";

/**
 * The design's print choice in the studio header (FE-02 §A3, SF-2): "In lụa · Một mặt", or "Chưa chọn cách in". On a
 * draft it opens the template's choices; "Đổi" saves what is pending, asks the BE to reprint the document with the
 * picked one, loads the answer (its ink list filled in, `normalizeInks`) and says the files must be drawn again.
 */
export function PrintChoiceControl() {
  const { design, printConfig, template } = useStudio();
  const { kind } = template.model;
  const print = useEditorState((s) => s.document.print);
  const options = printConfig.printOptions;
  const current = optionOf(
    options,
    print ? { methodCode: print.methodCode, layout: print.layout } : null,
  );
  const editable = allowedActions(design).includes("edit") && options.length > 0;
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<PrintOption | null>(null);
  const changer = useChangePrintChoice();
  const { busy, error } = changer;

  const name = current?.methodName ?? design.print?.methodName ?? print?.methodCode;
  const label =
    print && name
      ? printChoiceText(name, print.layout, kind)
      : options.length === 0
        ? L.noneTitle
        : L.notChosen;

  const change = async (option: PrintOption) => {
    if (await changer.change({ methodCode: option.methodCode, layout: option.printLayout }))
      setOpen(false);
  };

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        disabled={!editable}
        title={editable ? L.change : undefined}
        onClick={() => {
          setPicked(current ?? null);
          changer.clearError();
          setOpen(true);
        }}
        className="min-h-11 rounded-[var(--r-md)] px-3"
      >
        <Printer aria-hidden className="size-4" />
        <span className="ml-1.5 max-w-48 truncate">{label}</span>
      </Button>
      <Dialog open={open} onOpenChange={(next) => !busy && setOpen(next)}>
        <DialogContent className="bg-bg-surface text-ink-primary rounded-[var(--r-xl)] sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{L.change}</DialogTitle>
            <DialogDescription>{L.pickDescription}</DialogDescription>
          </DialogHeader>
          {print && !current ? <Alert tone="warning">{L.noLongerOffered}</Alert> : null}
          <PrintOptionCards
            options={options}
            kind={kind}
            value={picked ? optionKey(picked) : null}
            onChange={setPicked}
            label={L.change}
          />
          {error ? <Alert tone="danger">{error}</Alert> : null}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => setOpen(false)}
              className="min-h-11 rounded-[var(--r-md)] px-5"
            >
              {L.cancel}
            </Button>
            <Button
              type="button"
              disabled={busy || picked === null || picked === current}
              onClick={() => picked && void change(picked)}
              className="min-h-11 rounded-[var(--r-md)] px-5"
            >
              {L.confirm}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
