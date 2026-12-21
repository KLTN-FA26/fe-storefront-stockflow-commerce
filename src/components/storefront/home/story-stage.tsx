"use client";

import {
  Component,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import dynamic from "next/dynamic";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

import { STAGE_BACKDROPS } from "./data/landing-assets";
import { useShopName } from "./shop-name";
import {
  addJourney,
  BEATS,
  createJourney,
  JOURNEY_LENGTH,
  JOURNEY_START,
  labelTime,
  STILL_TIMES,
  type Journey,
} from "./stage/journey";
import { resolveStageMode, supportsWebgl } from "./stage/stage-mode";
import css from "./story.module.css";

import type { SceneApi, StageInput } from "./scene/story-scene";

gsap.registerPlugin(useGSAP, ScrollTrigger);

// three.js, R3F and the scene load only here, after the page is readable and only when the stage wants them.
const StoryScene = dynamic(() => import("./scene/story-scene"), { ssr: false });

const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
/** A switch for captures and diagnosis: `sessionStorage["landing:keep3d"] = "1"` leaves the frame-rate watch off. */
const KEEP_KEY = "landing:keep3d";
/** Another: `sessionStorage["landing:stage"] = "stills"` or `"stacked"` shows that fallback on a machine that needs neither. */
const FORCE_KEY = "landing:stage";
const BEAT_NAMES = [
  "Tệp thiết kế",
  "Báo giá và hợp đồng",
  "Mẫu in",
  "In, đóng thùng, nhập kho",
  "Xe nguyên chuyến",
] as const;

/** Anything the scene throws (a chunk that did not load, a shader the driver refuses) ends in the stills, not in a broken page. */
class SceneBoundary extends Component<
  { onFail(): void; children: ReactNode },
  { failed: boolean }
> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override componentDidCatch() {
    this.props.onFail();
  }

  override render() {
    return this.state.failed ? null : this.props.children;
  }
}

/** The block on stage at timeline time `t`: 0 is the opening screen, 1 to 5 the beats. */
const blockAt = (time: number) =>
  time < 0.06 ? 0 : Math.min(JOURNEY_LENGTH, Math.floor(time - 0.06) + 1);

/**
 * The stage of the opening screen and the five beats. The copy and the stills are its children, rendered on the
 * server and readable as they are; this component only decides how they are shown. With motion allowed it turns the
 * blocks into one sticky layer and drives them, and the 3D scene, from a single scrubbed ScrollTrigger timeline
 * (CSS sticky, no pin). Without WebGL, after a scene failure or a slow stretch it keeps the layer and cross-fades the
 * stills instead; for reduced motion it leaves the blocks stacked.
 */
export function StoryStage({
  children,
  truckModel = null,
}: {
  children: ReactNode;
  /** The supplied truck model's address, or null while the stage builds its own truck. */
  truckModel?: string | null;
}) {
  const { name, ink, printedName, setMode, setCupShot } = useShopName();
  const wrapper = useRef<HTMLElement>(null);
  const journey = useRef<Journey>({ ...JOURNEY_START });
  const input = useRef<StageInput>({ turn: 0, dragging: false, px: 0, py: 0 });
  const scene = useRef<SceneApi | null>(null);
  const trigger = useRef<ScrollTrigger | null>(null);
  const [conditions, setConditions] = useState<{ reducedMotion: boolean; webgl: boolean } | null>(
    null,
  );
  const [sceneFailed, setSceneFailed] = useState(false);
  const [tooSlow, setTooSlow] = useState(false);
  const [ready, setReady] = useState(false);
  const [onScreen, setOnScreen] = useState(true);
  const [near, setNear] = useState(false);
  const [keep, setKeep] = useState(false);

  // What the browser allows, asked once before the first paint after hydration, and again when the preference changes.
  useIsomorphicLayoutEffect(() => {
    const query = window.matchMedia(REDUCED_MOTION);
    const read = () => {
      let forced: string | null = null;
      try {
        forced = window.sessionStorage.getItem(FORCE_KEY);
      } catch {
        // Storage may be blocked; nothing is forced then.
      }
      setConditions({
        reducedMotion: query.matches || forced === "stacked",
        webgl: forced !== "stills" && supportsWebgl(document),
      });
    };
    read();
    try {
      setKeep(window.sessionStorage.getItem(KEEP_KEY) === "1");
    } catch {
      // Storage may be blocked; the watch then stays on.
    }
    query.addEventListener("change", read);
    return () => query.removeEventListener("change", read);
  }, []);

  const staged = conditions ? resolveStageMode({ ...conditions, sceneFailed, tooSlow }) : "stacked";
  useEffect(() => setMode(staged), [staged, setMode]);

  // Draw only while the stage is on screen and the tab is in front; mount the scene when the stage is near.
  useEffect(() => {
    const element = wrapper.current;
    if (!element) return;
    const seen = new IntersectionObserver(([entry]) => setOnScreen(entry?.isIntersecting ?? true));
    const close = new IntersectionObserver(([entry]) => entry?.isIntersecting && setNear(true), {
      rootMargin: "50% 0px",
    });
    seen.observe(element);
    close.observe(element);
    const visibility = () => setOnScreen((value) => (document.hidden ? false : value));
    document.addEventListener("visibilitychange", visibility);
    return () => {
      seen.disconnect();
      close.disconnect();
      document.removeEventListener("visibilitychange", visibility);
    };
  }, []);

  const scrollToBeat = useCallback((beat: number, behavior: ScrollBehavior = "smooth") => {
    const active = trigger.current;
    const label = BEATS[beat - 1];
    if (!active || !label) return;
    const top = active.start + ((active.end - active.start) * labelTime(label)) / JOURNEY_LENGTH;
    window.scrollTo({ top, behavior });
  }, []);

  useGSAP(
    () => {
      const element = wrapper.current;
      if (!element || staged === "stacked") return;
      const blocks = gsap.utils.toArray<HTMLElement>("[data-block]", element);
      const copies = blocks.map((block) => block.querySelector<HTMLElement>("[data-copy]"));
      const stills = blocks.map((block) => block.querySelector<HTMLElement>("[data-still]"));
      const dots = gsap.utils.toArray<HTMLElement>("[data-dot]", element);
      const pad = element.querySelector<HTMLElement>("[data-pad]");
      let shown = -1;
      const show = (index: number) => {
        if (index === shown) return;
        shown = index;
        blocks.forEach((block, at) => block.setAttribute("data-active", String(at === index)));
        dots.forEach((dot, at) =>
          at + 1 === index
            ? dot.setAttribute("aria-current", "step")
            : dot.removeAttribute("aria-current"),
        );
        pad?.setAttribute("data-off", String(index !== 0));
      };

      const state = journey.current;
      Object.assign(state, JOURNEY_START);
      const timeline = gsap.timeline({
        defaults: { ease: "none" },
        // The timeline's own update, not the trigger's: with a scrub the time is still moving after the last scroll event.
        onUpdate: () => show(blockAt(timeline.time())),
        scrollTrigger: {
          trigger: element,
          start: () =>
            `top ${parseFloat(getComputedStyle(element).getPropertyValue("--header-h")) || 0}px`,
          end: "bottom bottom",
          scrub: 0.6,
          invalidateOnRefresh: true,
        },
      });
      trigger.current = timeline.scrollTrigger ?? null;
      addJourney(timeline, state);

      // The copy and the stills change with the beat: the old block leaves faster than the new one arrives (2:3).
      for (let beat = 1; beat <= JOURNEY_LENGTH; beat += 1) {
        const at = beat - 1;
        const leaving = copies[beat - 1];
        const arriving = copies[beat];
        if (leaving)
          timeline.to(leaving, { opacity: 0, y: -16, duration: 0.1, ease: "power1.in" }, at);
        if (arriving)
          timeline.fromTo(
            arriving,
            { opacity: 0, y: 24 },
            { opacity: 1, y: 0, duration: 0.15, ease: "power2.out" },
            at + 0.1,
          );
        if (stills[beat - 1])
          timeline.to(stills[beat - 1]!, { opacity: 0, duration: 0.2 }, at + 0.04);
        if (stills[beat])
          timeline.fromTo(stills[beat]!, { opacity: 0 }, { opacity: 1, duration: 0.2 }, at + 0.06);
      }
      // Notes on the stage itself (the approved-sample chip, the vehicle card) come and go at their own moment.
      gsap.utils.toArray<HTMLElement>("[data-show-at]", element).forEach((note) => {
        const from = Number(note.dataset.showAt);
        const until = Number(note.dataset.hideAt);
        timeline.fromTo(
          note,
          { opacity: 0, y: 12 },
          { opacity: 1, y: 0, duration: 0.12, ease: "power2.out" },
          from,
        );
        if (Number.isFinite(until))
          timeline.to(note, { opacity: 0, duration: 0.08, ease: "power1.in" }, until);
      });
      // The note under the cup belongs to the opening screen only.
      const heroNote = element.querySelector<HTMLElement>("[data-hero-note]");
      if (heroNote) timeline.to(heroNote, { opacity: 0, duration: 0.1, ease: "power1.in" }, 0);
      timeline.set({}, {}, JOURNEY_LENGTH);
      show(blockAt(timeline.time()));

      // A link inside a beat that takes focus brings its beat on stage.
      const onFocus = (event: FocusEvent) => {
        const block = (event.target as HTMLElement).closest<HTMLElement>("[data-block]");
        const index = block ? blocks.indexOf(block) : -1;
        if (index > 0 && index !== shown) scrollToBeat(index, "auto");
      };
      element.addEventListener("focusin", onFocus);
      return () => {
        element.removeEventListener("focusin", onFocus);
        trigger.current = null;
        blocks.forEach((block) => block.removeAttribute("data-active"));
        gsap.set([...copies, ...stills, heroNote].filter(Boolean), {
          clearProps: "opacity,transform",
        });
        Object.assign(state, JOURNEY_START);
      };
    },
    { scope: wrapper, dependencies: [staged, scrollToBeat], revertOnUpdate: true },
  );

  // Dragging turns the cup on the opening screen.
  const dragFrom = useRef<number | null>(null);
  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    dragFrom.current = event.clientX;
    input.current.dragging = true;
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (dragFrom.current === null) return;
    input.current.turn += (event.clientX - dragFrom.current) * 0.01;
    dragFrom.current = event.clientX;
  };
  const onPointerUp = () => {
    dragFrom.current = null;
    input.current.dragging = false;
  };

  // The camera leans a little after the pointer, wherever it is over the stage.
  const onLean = (event: React.PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    input.current.px = ((event.clientX - box.left) / box.width) * 2 - 1;
    input.current.py = ((event.clientY - box.top) / box.height) * 2 - 1;
  };
  const onLeanEnd = () => {
    input.current.px = 0;
    input.current.py = 0;
  };

  const onReady = useCallback((api: SceneApi | null) => {
    scene.current = api;
    setReady(api !== null);
  }, []);
  const onSlow = useCallback(() => setTooSlow(true), []);
  const onFail = useCallback(() => setSceneFailed(true), []);

  // When the stage has scrolled away, keep a picture of the cup as the visitor made it, for the closing section.
  const pictured = useRef("");
  useEffect(() => {
    const api = scene.current;
    const key = `${name.trim()}|${ink}`;
    if (onScreen || !api || !ready || key === pictured.current) return;
    pictured.current = key;
    setCupShot(api.snapshot(JOURNEY_START, 960));
  }, [onScreen, ready, name, ink, setCupShot]);

  // Development only: `await __landingStills()` answers the six stills A5-0 to A5-5 drawn from the live scene.
  useEffect(() => {
    if (process.env.NODE_ENV === "production" || !ready) return;
    const host = window as unknown as { __landingStills?: () => string[] };
    host.__landingStills = () =>
      STILL_TIMES.map((time) => {
        const state = createJourney();
        const timeline = gsap.timeline({ paused: true, defaults: { ease: "none" } });
        addJourney(timeline, state);
        timeline.time(time);
        const shot = scene.current?.snapshot(state, 3200) ?? "";
        timeline.kill();
        return shot;
      });
    return () => {
      delete host.__landingStills;
    };
  }, [ready]);

  return (
    <section
      ref={wrapper}
      className={css.story}
      data-stage={staged}
      data-ready={ready}
      aria-label="Từ tệp thiết kế đến chuyến xe"
    >
      <div className={css.layer} onPointerMove={onLean} onPointerLeave={onLeanEnd}>
        <div className={css.visual} aria-hidden="true">
          {staged === "scene" && near && ink ? (
            <SceneBoundary onFail={onFail}>
              <StoryScene
                journey={journey}
                input={input}
                ink={ink}
                shopName={name}
                labelName={printedName}
                truckModel={truckModel}
                backdrops={STAGE_BACKDROPS}
                active={onScreen}
                keep={keep}
                onReady={onReady}
                onSlow={onSlow}
                onFail={onFail}
              />
            </SceneBoundary>
          ) : null}
          <div className={css.scrim} />
          <div
            data-pad
            className={css.pad}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
          />
        </div>
        {children}
        <ol className={css.dots} aria-label="Năm chặng của một đơn hàng">
          {BEAT_NAMES.map((beat, index) => (
            <li key={beat}>
              <button
                type="button"
                data-dot
                className={css.dot}
                aria-label={`Chặng ${index + 1}: ${beat}`}
                onClick={() => scrollToBeat(index + 1)}
              />
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
