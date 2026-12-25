import { describe, expect, it } from "vitest";

import { found, listRowsOf, newestTalkOf } from "../list-rows";
import { chatConversationDtoSchema } from "../schemas";

import { conversationJson } from "./fixtures";

const row = (id: string, fields: Record<string, unknown>) =>
  chatConversationDtoSchema.parse(conversationJson({ id, ...fields }));

const old = row("old", { lastMessageAt: "2026-12-01T00:00:00Z" });
const recent = row("recent", { lastMessageAt: "2026-12-20T00:00:00Z" });
const closed = row("closed", { status: "CLOSED", lastMessageAt: "2026-12-24T00:00:00Z" });
const merged = row("merged", {
  mergedIntoId: "recent",
  lastMessageAt: "2026-12-25T00:00:00Z",
});

describe("the list of conversations", () => {
  it("puts the one spoken in last first, folds the ended ones, and never lists a merged one", () => {
    const { open, ended } = listRowsOf([old, closed, merged, recent]);
    expect(open.map(({ id }) => id)).toEqual(["recent", "old"]);
    expect(ended.map(({ id }) => id)).toEqual(["closed"]);
  });

  it("opens the newest open one by itself, an ended one only when there is no other", () => {
    expect(newestTalkOf([closed, old, recent])?.id).toBe("recent");
    expect(newestTalkOf([closed])?.id).toBe("closed");
    expect(newestTalkOf([])).toBeUndefined();
  });
});

describe("looking for a conversation", () => {
  it("finds it by any of its words, with or without their marks", () => {
    const texts = ["Ly giấy Tết 2027", null, "Đang chờ báo giá"];
    expect(found("ly giay", texts)).toBe(true);
    expect(found("DANG 2027", texts)).toBe(true);
    expect(found("túi", texts)).toBe(false);
    // By the beginning of a word: "et" does not find "Tết".
    expect(found("et", texts)).toBe(false);
  });
});
