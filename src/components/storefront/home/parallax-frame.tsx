"use client";

import { useRef, type ReactNode } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(useGSAP, ScrollTrigger);

/**
 * A full-bleed picture frame whose picture drifts 40 px as the frame crosses the screen (transform only, scrubbed).
 * The picture is 40 px taller than the frame so no edge shows. Stands still for reduced motion.
 */
export function ParallaxFrame({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  const frame = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      const media = gsap.matchMedia();
      media.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.fromTo(
          "[data-drift]",
          { y: -40 },
          {
            y: 0,
            ease: "none",
            scrollTrigger: {
              trigger: frame.current,
              start: "top bottom",
              end: "bottom top",
              scrub: true,
            },
          },
        );
      });
    },
    { scope: frame },
  );
  return (
    <div ref={frame} className={className}>
      <div data-drift className="absolute inset-x-0 top-0 -bottom-10">
        {children}
      </div>
    </div>
  );
}
