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
 * A section whose body comes from the back end (seller profile, print facts) or is a figure. The page hands the
 * renderer a component for the slot; its heading always shows, and the body says so when the data is missing.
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

/** One figure or short answer a reader comes for, with what it applies to. */
export interface KeyFact {
  label: string;
  /** The answer itself: "7 ngày", "Không huỷ được". */
  value: string;
  note?: Rich;
}

/** The answers at the top of a page. What stands here is not repeated in the sections below. */
export interface KeyFacts {
  /** The anchor other pages link to, when the block replaces a section. */
  id?: string;
  title: string;
  /** The facts follow one another in time. */
  inOrder?: boolean;
  items: readonly KeyFact[];
  foot?: Rich;
}

export interface ReadingPageContent {
  title: string;
  /** The answer to the page's question, two or three plain sentences. */
  summary: readonly Rich[];
  key?: KeyFacts;
  /** The day the text was last changed (ISO date), not the day it is read. */
  updated: string;
  description: string;
  sections: readonly ContentSection[];
  related: readonly PageLink[];
}

/** What the order is, to look at, once a step is done. */
export type ProcessThing = "file" | "contract" | "sheet" | "cup" | "carton" | "truck";

export interface ProcessStep {
  id: string;
  title: string;
  /** The step waits for the customer: marked, so a buyer sees their own part at a glance. */
  yours?: boolean;
  who: Rich;
  when?: Rich;
  get?: Rich;
  /** The steps shown in the opening: the thing, and the step's name in two or three words. */
  thing?: ProcessThing;
  short?: string;
}

/** A stretch of the order. */
export interface ProcessPhase {
  title: string;
  steps: readonly ProcessStep[];
}

export interface ProcessPageContent {
  title: string;
  summary: readonly Rich[];
  updated: string;
  description: string;
  phases: readonly ProcessPhase[];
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
  related: readonly PageLink[];
}

export const isSlotSection = (section: ContentSection): section is SlotSection => "slot" in section;
