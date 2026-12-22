"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useEffect } from "react";

/** What comes in by itself inside a section, one after another, without the section having to say so. */
const BLOCKS = 'tbody tr, dl > div, ul > li, details, figure, [data-enter="rise"]';

/**
 * How the sections under the journey come onto the screen, in the journey's own language: a hairline fills across
 * the top of the section (as the journey's rail does), the headline rises out of a mask (as its lines do), the
 * rows and pictures follow one after another, and a picture marked as a window opens from a framed cut to its full
 * size with the scroll. One place for all of it, so no section just scrolls by and none invents its own entrance.
 * Mounted once on the home page; a visitor who asked for less motion gets the page as served.
 */
export function SectionEntrances() {
  useEffect(() => {
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      gsap.registerPlugin(ScrollTrigger);
      const all = <T extends HTMLElement>(selector: string, root: ParentNode = document) =>
        Array.from(root.querySelectorAll<T>(selector));

      for (const rule of all('[data-enter="rule"]')) {
        gsap.fromTo(
          rule,
          { scaleX: 0 },
          {
            scaleX: 1,
            ease: "none",
            scrollTrigger: { trigger: rule, start: "top 100%", end: "top 45%", scrub: 0.9 },
          },
        );
      }
      for (const title of all('[data-enter="title"]')) {
        gsap.fromTo(
          title,
          { clipPath: "inset(0% 0% 100% 0%)", y: 40 },
          {
            clipPath: "inset(-12% -2% -12% -2%)",
            y: 0,
            duration: 1.25,
            ease: "power3.out",
            scrollTrigger: { trigger: title, start: "top 95%", once: true },
          },
        );
      }
      for (const frame of all('[data-enter="window"]')) {
        gsap.fromTo(
          frame,
          { clipPath: "inset(12% 9% 12% 9% round 28px)" },
          {
            clipPath: "inset(0% 0% 0% 0% round 0px)",
            ease: "none",
            scrollTrigger: { trigger: frame, start: "top 100%", end: "top 22%", scrub: 0.9 },
          },
        );
      }
      for (const section of all("[data-landing]")) {
        const found = all(BLOCKS, section);
        // A row inside a figure, or a list inside a closed disclosure, comes in with what holds it.
        const blocks = found.filter(
          (block) => !found.some((other) => other !== block && other.contains(block)),
        );
        if (blocks.length === 0) continue;
        // They start as soon as they are in the window and take their time: nothing appears at once.
        gsap.set(blocks, { opacity: 0, y: 22 });
        ScrollTrigger.batch(blocks, {
          start: "top 97%",
          once: true,
          onEnter: (batch) =>
            gsap.to(batch, {
              opacity: 1,
              y: 0,
              duration: 1.05,
              stagger: 0.09,
              ease: "power2.out",
              overwrite: true,
              clearProps: "transform",
            }),
        });
      }
    });
    return () => media.revert();
  }, []);
  return null;
}
