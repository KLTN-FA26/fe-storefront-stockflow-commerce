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
    }
  /** Rules under their names, set large: a register of things of one kind. */
  | { kind: "register"; rows: readonly { term: string; href?: string; text: Rich }[] }
  /** What must all be in place before something happens. */
  | { kind: "checks"; items: readonly Rich[] }
  /** Figures that need no more than their label. */
  | { kind: "figures"; items: readonly { value: string; label: string }[] }
  /** Terms counted in days, each drawn as long as it is; every one starts from an event of its own. */
  | { kind: "days"; items: readonly { days: number; label: string; note?: Rich }[] }
  /** Days before and after one day, on one line drawn to scale. `at` counts from that day, 0. */
  | { kind: "reminders"; day: string; marks: readonly { at: number; label: string }[] }
  /** Terms that follow one another, on one line, each from the event that starts it. */
  | {
      kind: "terms";
      spans: readonly { from: string; days: number; label: string; note?: Rich }[];
      end: string;
    }
  /** A procedure as one line between the two who act, handed from one to the other. */
  | { kind: "handover"; steps: readonly HandoverStep[] }
  /** Alternatives side by side. `joint` is the word between them. */
  | { kind: "choices"; joint?: string; items: readonly Choice[] }
  /** What is possible at each stretch of an order, in time. */
  | {
      kind: "stages";
      items: readonly { when: string; open: boolean; answer: string; text?: Rich }[];
    }
  /** A paper as it looks, always marked as a sample; its fields carry the rule, never invented data. */
  | { kind: "sheet"; sheet: SampleSheet }
  /** A figure of the page itself, by the name the page gives it. */
  | { kind: "figure"; name: string };

export interface HandoverStep {
  who: "customer" | "company";
  title: string;
  /** Who it is on the company's side. */
  by?: string;
  text?: Rich;
  /** Taken only in some cases. */
  optional?: boolean;
}

export interface Choice {
  title: string;
  /** Set as large as it matters: "10 phút", "PNG, JPEG, WebP". */
  figure?: string;
  text?: Rich;
  /** The same questions asked of each alternative. */
  rows?: readonly { label: string; text: Rich }[];
  items?: readonly Rich[];
}

export interface SampleSheet {
  title: string;
  rows?: readonly { label: string; text: Rich }[];
  /** Boxes to choose from, none of them ticked. `round` when only one can be chosen. */
  options?: { label?: string; round?: boolean; items: readonly string[] };
  foot?: Rich;
}

/** What every section starts with. */
interface SectionHead {
  id: string;
  title: string;
  /** The rule itself in one sentence: whoever reads only these sentences knows the policy. */
  point?: Rich;
  /** The one figure of a section of plain text, set beside it. */
  figure?: string;
  /** A stretch of the page on the page's own colour, from edge to edge. */
  ground?: boolean;
}

/** A section written here. */
export interface StaticSection extends SectionHead {
  blocks: readonly ContentBlock[];
}

/**
 * A section whose body comes from the back end (seller profile, print facts) or is a figure. The page hands the
 * renderer a component for the slot; its heading always shows, and the body says so when the data is missing.
 */
export interface SlotSection extends SectionHead {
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
  /** The answer in one sentence; `a` is the rest of it. */
  point: string;
  a?: Rich;
  /** The one figure of the answer, set beside it. */
  figure?: string;
  link: PageLink;
}

export interface FaqGroup {
  id: string;
  title: string;
  /** Stands on the page's own colour. */
  ground?: boolean;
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
