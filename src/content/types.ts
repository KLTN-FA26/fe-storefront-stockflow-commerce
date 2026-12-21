/**
 * The shape of the public content pages (SO-DO-TRANG.md §2). Text is plain Vietnamese with one piece of markup,
 * `[label](/path)` for a link, so a page reads as written and a link is still a real `<a>`. Every rule a sentence
 * states is mapped to its source in docs/content-sources.md.
 */

/** Text with `[label](href)` links. */
export type Rich = string;

export type ContentBlock =
  | { kind: "p"; text: Rich }
  | { kind: "list"; items: readonly Rich[]; ordered?: boolean }
  | {
      kind: "table";
      caption: string;
      head: readonly string[];
      rows: readonly (readonly Rich[])[];
    };

/** A section written here. */
export interface StaticSection {
  id: string;
  title: string;
  blocks: readonly ContentBlock[];
}

/**
 * A section whose body comes from the back end (seller profile, print facts). The page hands the renderer a component
 * for the slot; it draws nothing, heading included, while the data is missing.
 */
export interface SlotSection {
  id: string;
  title: string;
  slot: string;
}

export type ContentSection = StaticSection | SlotSection;

export interface PageLink {
  href: string;
  label: string;
}

export interface ReadingPageContent {
  title: string;
  /** The answer to the page's question, two or three plain sentences. */
  summary: readonly Rich[];
  /** The day the text was last changed (ISO date), not the day it is read. */
  updated: string;
  description: string;
  sections: readonly ContentSection[];
  related: readonly PageLink[];
}

export interface ProcessStep {
  id: string;
  title: string;
  who: Rich;
  when?: Rich;
  get?: Rich;
}

export interface ProcessPageContent {
  title: string;
  summary: readonly Rich[];
  updated: string;
  description: string;
  steps: readonly ProcessStep[];
  sections: readonly StaticSection[];
  related: readonly PageLink[];
}

export interface FaqItem {
  q: string;
  a: Rich;
  link: PageLink;
}

export interface FaqGroup {
  id: string;
  title: string;
  items: readonly FaqItem[];
}

export interface FaqPageContent {
  title: string;
  summary: readonly Rich[];
  updated: string;
  description: string;
  groups: readonly FaqGroup[];
}

export const isSlotSection = (section: ContentSection): section is SlotSection => "slot" in section;
