/** What a text says until the customer has written their own: a new text, and the shop's name on a sample. */
export const PLACEHOLDERS = { text: "Nhập chữ", name: "Tên quán" } as const;

const spoken = (words: string) => words.trim().replace(/\s+/g, " ").toLocaleLowerCase("vi");
const ALL = Object.values(PLACEHOLDERS);

/** The placeholder `content` still is, in whatever letters and lines it was set; null for the customer's own words. */
export const placeholderIn = (content: string): string | null =>
  ALL.find((words) => spoken(words) === spoken(content)) ?? null;
