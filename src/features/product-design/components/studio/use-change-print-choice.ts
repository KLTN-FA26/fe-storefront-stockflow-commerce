"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { changePrintChoice } from "../../api";
import { normalizeInks } from "../../engine/document/inks";
import { facePrinted } from "../../engine/surfaces/print-frames";
import { describeDesignError } from "../../errors";
import { invalidateDesign } from "../../mutations";
import { PRINT_CHOICE_LABELS as L } from "../../print-labels";
import { isStored } from "./use-autosave";
import { useStudio } from "./studio-context";

const NOT_SAVED = "Chưa lưu được thay đổi. Hãy lưu thiết kế rồi đổi cách in.";

/**
 * Prints the open draft with another method / layout (FE-02 §A3): saves what is pending, asks the BE, loads its answer
 * (the ink list filled in, `normalizeInks`), re-reads the design and says the files must be drawn again. `change`
 * answers whether it went through; `error` says why not.
 */
export function useChangePrintChoice() {
  const { design, editor, autosave, announce, surfaces, template } = useStudio();
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const change = async (choice: { methodCode: string; layout: string }): Promise<boolean> => {
    setBusy(true);
    setError(null);
    try {
      await autosave.flush();
      if (!isStored(autosave.latestState())) {
        setError(NOT_SAVED);
        return false;
      }
      const record = await changePrintChoice(design.id, {
        version: autosave.knownVersion(),
        ...choice,
      });
      // Saving goes on from the answer's version; the filled-in ink list is then saved with it.
      autosave.resume(record.version, record.checksum);
      editor.replaceDocument(normalizeInks(record.document));
      // A layout that leaves the open face out (a bag's back on one side) opens the first face it prints.
      const cup = template.model.kind === "parametric-cup";
      const prints = (code: string) => facePrinted(choice.layout, code, cup);
      const first = surfaces.order.find(prints);
      if (!prints(editor.store.getState().activeSurface) && first) editor.setActiveSurface(first);
      void invalidateDesign(client, design.id);
      announce(L.changed);
      return true;
    } catch (failure) {
      setError(describeDesignError(failure));
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { change, busy, error, clearError: () => setError(null) };
}
