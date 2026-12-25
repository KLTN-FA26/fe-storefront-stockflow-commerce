import { useRef } from "react";

import type { Draft } from "../outgoing";

/**
 * Writes a chosen answer into the message box. Another choice takes the place of the one before; what the customer wrote
 * themselves is kept, the answer goes under it.
 */
export function usePaperAnswer(draft: Draft, setDraft: (next: Partial<Draft>) => void) {
  const last = useRef<{ own: string; text: string } | null>(null);
  return (words: string) => {
    const untouched = last.current !== null && draft.text === last.current.text;
    const own = untouched ? (last.current?.own ?? "") : draft.text.trimEnd();
    const text = own ? `${own}\n${words}` : words;
    last.current = { own, text };
    setDraft({ text });
  };
}
