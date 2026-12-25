/**
 * The shape of the public content pages (SO-DO-TRANG.md §2). Text is plain Vietnamese with one piece of markup,
 * `[label](/path)` for a link, so a page reads as written and a link is still a real `<a>`. Every rule a sentence
 * states is mapped to its source in docs/content-sources.md.
 */

/** Text with `[label](href)` links. */
export type Rich = string;

/** What every page says of itself. */
export interface PageText {
  /** The page's heading. */
  title: string;
  /** For the browser's tab, a search result and a shared link, where the heading alone does not say what it is about. */
  seoTitle?: string;
  /** Under 155 characters: what is longer is cut off in a search result. */
  description: string;
}

/** One figure or short answer a reader comes for, with what it applies to. */
export interface KeyFact {
  label: string;
  /** The answer itself: "7 ngày", "Không hủy được". */
  value: string;
  note?: Rich;
}

/** The answers at the top of a page. What stands here is not repeated in the sections below. */
export interface KeyFacts {
  /** The anchor other pages link to, when the block replaces a section. */
  id?: string;
  title: string;
  /** The facts follow one another in time. */
  items: readonly KeyFact[];
  foot?: Rich;
}
