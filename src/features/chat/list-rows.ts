import { isEnded } from "./message-selectors";
import { listedConversations } from "./project-conversations";

import type { ChatConversation } from "./types";

const timeOf = (row: ChatConversation) =>
  Date.parse(row.lastMessageAt ?? row.lastMessage?.sentAt ?? row.createdAt ?? "") || 0;

export interface ListRows {
  open: ChatConversation[];
  /** Folded at the end of the list. */
  ended: ChatConversation[];
}

/**
 * The list as the customer reads it: every conversation still open, the one spoken in last first, whatever it is about;
 * the ended ones apart. One merged into another is never listed (`listedConversations`).
 */
export function listRowsOf(conversations: readonly ChatConversation[]): ListRows {
  const rows = [...listedConversations(conversations)].sort((a, b) => timeOf(b) - timeOf(a));
  return {
    open: rows.filter((row) => !isEnded(row.status)),
    ended: rows.filter((row) => isEnded(row.status)),
  };
}

/** The conversation `/chat` opens by itself: the first of the list, an ended one only when nothing else is left. */
export function newestTalkOf(conversations: readonly ChatConversation[]) {
  const { open, ended } = listRowsOf(conversations);
  return open[0] ?? ended[0];
}

/** Its words without their marks and in small letters: "Ly giấy Tết" is found by "ly giay". */
const plainWords = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replaceAll("đ", "d")
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

/** Whether every word looked for begins one of the words of `texts`. */
export function found(query: string, texts: readonly (string | null | undefined)[]): boolean {
  const said = plainWords(texts.filter(Boolean).join(" "));
  return plainWords(query).every((word) => said.some((one) => one.startsWith(word)));
}
