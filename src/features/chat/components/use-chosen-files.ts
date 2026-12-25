"use client";

import { useState } from "react";

import { chatFileProblem } from "../schemas";

import type { Draft } from "../outgoing";

/** The files picked, dropped or pasted into a message; one that cannot be sent is left out and said why. */
export function useChosenFiles(draft: Draft, setDraft: (next: Partial<Draft>) => void) {
  const [problem, setProblem] = useState<string | null>(null);
  return {
    problem,
    add: (chosen: Iterable<File>) => {
      const files = [...chosen];
      if (files.length === 0) return;
      const bad = files.map(chatFileProblem).find((why) => why !== null) ?? null;
      setProblem(bad);
      const good = files.filter((file) => chatFileProblem(file) === null);
      if (good.length > 0) setDraft({ files: [...draft.files, ...good] });
    },
    remove: (file: File) => {
      setProblem(null);
      setDraft({ files: draft.files.filter((held) => held !== file) });
    },
    clear: () => setProblem(null),
  };
}

export type ChosenFilesState = ReturnType<typeof useChosenFiles>;
