"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useEffect } from "react";

/** What comes in by itself inside a section, one after another, without the section having to say so. */
const BLOCKS = 'tbody tr, dl > div, ul > li, details, figure, [data-enter="rise"]';

/**
 * How the sections under the journey come onto the screen, in the journey's own language: a hairline fills across
 * the top of the section (as the journey's rail does), the headline rises out of a mask (as its lines do), the
 * rows and pictures follow one after another. A picture is arrived at by a camera: it is come in on, out of focus
 * and under-exposed, and is sharp and lit by the time it is the screen's subject. Between two sections there is no
 * edge passing by: the one leaving goes down into the dark as the one arriving comes up out of it, the dip the
 * journey ends on. One place for all of it, so no section just scrolls by and none invents its own entrance.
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
        const camera = frame.querySelector<HTMLElement>("[data-camera]") ?? frame.firstElementChild;
        if (!camera) continue;
        gsap.fromTo(
          camera,
          { scale: 1.2, filter: "blur(14px) brightness(0.5)" },
          {
            scale: 1,
            filter: "blur(0px) brightness(1)",
            ease: "sine.out",
            scrollTrigger: { trigger: frame, start: "top 100%", end: "top 26%", scrub: 1 },
          },
        );
        // What stands in front of the lens stays sharp and settles with the camera's move.
        for (const subject of all("[data-subject]", frame)) {
          gsap.fromTo(
            subject,
            { yPercent: 9, scale: 1.06 },
            {
              yPercent: 0,
              scale: 1,
              ease: "sine.out",
              scrollTrigger: { trigger: frame, start: "top 100%", end: "top 26%", scrub: 1 },
            },
          );
        }
      }
      // The dip between two sections: a dark that each section carries, down as it arrives, up as it leaves.
      for (const section of all("[data-landing]")) {
        const dip = document.createElement("span");
        dip.setAttribute("aria-hidden", "true");
        dip.dataset.dip = "";
        dip.style.cssText =
          "position:absolute;inset:0;z-index:6;pointer-events:none;background:#0d0d0c;opacity:0";
        if (getComputedStyle(section).position === "static") section.style.position = "relative";
        section.append(dip);
        const to = gsap.quickTo(dip, "opacity", { duration: 0.6, ease: "power2.out" });
        const place = () => {
          const box = section.getBoundingClientRect();
          const screen = window.innerHeight;
          const arriving = Math.min(1, Math.max(0, (box.top - screen * 0.5) / (screen * 0.5)));
          const leaving = Math.min(1, Math.max(0, (screen * 0.42 - box.bottom) / (screen * 0.42)));
          to(Math.max(arriving * 0.72, leaving * 0.8));
        };
        ScrollTrigger.create({
          trigger: section,
          start: "top bottom",
          end: "bottom top",
          onUpdate: place,
          onRefresh: place,
        });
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
    return () => {
      media.revert();
      for (const dip of document.querySelectorAll("[data-landing] > span[data-dip]")) dip.remove();
    };
  }, []);
  return null;
}
