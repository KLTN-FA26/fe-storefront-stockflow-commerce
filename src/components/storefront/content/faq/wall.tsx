"use client";

import {
  type CSSProperties,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { TONES, type Tone } from "@/constants/tones";
import { cn } from "@/lib/cn";

import { useOpenQuestion } from "./open-question";
import css from "./wall.module.css";

export interface WallTopic {
  id: string;
  title: string;
  items: readonly {
    id: string;
    q: string;
    /** The colour of the page that settles it. */
    tone: Tone;
    answer: ReactNode;
  }[];
}

/** The question an address means: its own, or the first of the topic it names. */
const named = (topics: readonly WallTopic[], address: string) =>
  topics.find(({ id }) => id === address)?.items[0]?.id ??
  topics.flatMap(({ items }) => items).find(({ id }) => id === address)?.id;

/**
 * Every question at once, topic by topic, each on a line in the ink of the page that settles it. A question pressed is
 * covered by that ink, and from its height the ink spreads over the field beside the questions, where the answer is
 * printed on it. No question moves for it, and one of them is always open.
 */
export function Wall({
  topics,
  first,
  children,
}: {
  topics: readonly WallTopic[];
  first: string;
  /** The page's title, over the questions. */
  children: ReactNode;
}) {
  const wall = useRef<HTMLDivElement>(null);
  const { open, last, show } = useOpenQuestion(first, (address) => named(topics, address));
  const [from, setFrom] = useState<CSSProperties>();

  // Not a prop: React knows `hidden` as yes or no only, and this third state is the one the browser's own search opens.
  useLayoutEffect(() => {
    for (const answer of wall.current?.querySelectorAll("[data-answer]") ?? []) {
      if (answer.getAttribute("data-answer") === "shut")
        answer.setAttribute("hidden", "until-found");
      else answer.removeAttribute("hidden");
    }
  }, [open, last]);

  useEffect(() => {
    const root = wall.current;
    const found = ({ target }: Event) => {
      const answer = (target as Element).closest<HTMLElement>("[data-answer]");
      if (answer?.dataset.of) show(answer.dataset.of);
    };
    root?.addEventListener("beforematch", found);
    return () => root?.removeEventListener("beforematch", found);
  }, [show]);

  const press = (question: string, line: HTMLElement) => {
    const field = wall.current?.getBoundingClientRect();
    const strip = line.getBoundingClientRect();
    if (field) {
      setFrom({
        "--above": `${strip.top - field.top}px`,
        "--below": `${field.bottom - strip.bottom}px`,
      } as CSSProperties);
    }
    show(question);
  };

  return (
    <div ref={wall} className={css.wall}>
      {children}
      {topics.map((topic) => (
        <section
          key={topic.id}
          id={topic.id}
          aria-labelledby={`${topic.id}-ten`}
          className={css.topic}
        >
          <h2
            id={`${topic.id}-ten`}
            className="text-support pr-4 leading-tight font-semibold text-balance"
          >
            {topic.title}
          </h2>
          <ul className={css.questions}>
            {topic.items.map(({ id, q, tone, answer }) => {
              const { ground, words } = TONES[tone];
              const shown = id === open ? "open" : id === last ? "last" : "shut";
              return (
                <li key={id} id={id}>
                  <h3>
                    <button
                      type="button"
                      id={`${id}-hoi`}
                      aria-expanded={shown === "open"}
                      // Pressing it again would leave nothing open: one of them always is.
                      aria-disabled={shown === "open" || undefined}
                      aria-controls={`${id}-dap`}
                      data-words={shown === "open" ? words : undefined}
                      // A light stock would not be seen as a line on this ground: there it is drawn in the ink of the words.
                      style={
                        {
                          "--tone": ground,
                          "--line": words === "paper" ? ground : "currentcolor",
                        } as CSSProperties
                      }
                      className={cn("text-ink-primary", css.question)}
                      onClick={(event) => press(id, event.currentTarget)}
                    >
                      {q}
                    </button>
                  </h3>
                  <div
                    id={`${id}-dap`}
                    role="region"
                    aria-labelledby={`${id}-hoi`}
                    data-answer={shown}
                    data-of={id}
                    inert={shown === "last"}
                    style={shown === "open" ? from : undefined}
                    className={css.answer}
                  >
                    {answer}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
