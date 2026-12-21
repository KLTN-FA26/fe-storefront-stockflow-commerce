"use client";

import { Component, Suspense, useEffect, useRef, type ReactNode, type RefObject } from "react";
import { Environment, Lightformer, useGLTF } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { getConsoleFunction, setConsoleFunction, type PerspectiveCamera } from "three";

import { createFpsWatch } from "../stage/fps-watch";
import { JOURNEY_START, type Journey } from "../stage/journey";

import { createStageWorld, type StageInput, type StageWorld } from "./stage-world";

export type { StageInput } from "./stage-world";

const FIELD_OF_VIEW = 28;

/*
 * React Three Fiber 9 keeps a `THREE.Clock` in its store, and three r183+ warns that the class is deprecated every
 * time one is made. Nothing here uses that clock (the scene runs on the frame's own delta), and the library has no
 * setting to leave it out, so this one message is dropped; every other message from three is passed on untouched.
 */
if (!getConsoleFunction()) {
  setConsoleFunction((type: "log" | "warn" | "error", message: string, ...params: unknown[]) => {
    if (type === "warn" && message.includes("Clock: This module has been deprecated")) return;
    console[type](message, ...params);
  });
}

export interface SceneApi {
  /** A 16:10 picture of the scene at the given state, as a data URL (see `StageWorld.snapshot`). */
  snapshot(state: Journey, width: number): string;
}

export interface StorySceneProps {
  /** Written by the stage's timeline and its pointer handlers, read here every frame: refs, so no render takes part. */
  journey: RefObject<Journey>;
  input: RefObject<StageInput>;
  ink: string;
  shopName: string;
  /** The text on the carton's label: the shop's name, or the default when nothing was typed. */
  labelName: string;
  /** The supplied truck model's address, when its file is in `public/`. */
  truckModel: string | null;
  /** The supplied backdrop photographs: which beat's (0 to 4) and where. */
  backdrops: readonly { index: number; src: string }[];
  /** False while the stage is off screen or the tab is hidden: nothing is drawn. */
  active: boolean;
  /** Leave the frame-rate watch off (captures, diagnosis). */
  keep: boolean;
  /** Called with the scene once it can draw, and with null when it goes. */
  onReady(api: SceneApi | null): void;
  onSlow(): void;
  onFail(): void;
}

/** A model that does not load or parse leaves the built truck on stage: never a broken scene. */
class ModelBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override render() {
    return this.state.failed ? null : this.props.children;
  }
}

function TruckModel({ src, world }: { src: string; world: RefObject<StageWorld | null> }) {
  const { scene: model } = useGLTF(src, false, true);
  useEffect(() => {
    world.current?.useTruckModel(model);
  }, [model, world]);
  return null;
}

function Stage({
  journey,
  input,
  ink,
  shopName,
  labelName,
  truckModel,
  backdrops,
  keep,
  onReady,
  onSlow,
}: Omit<StorySceneProps, "active" | "onFail">) {
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  const camera = useThree((state) => state.camera) as PerspectiveCamera;
  const size = useThree((state) => state.size);
  const setDpr = useThree((state) => state.setDpr);
  const world = useRef<StageWorld | null>(null);
  const watch = useRef<ReturnType<typeof createFpsWatch> | null>(null);
  const lightened = useRef(false);

  useEffect(() => {
    const built = createStageWorld(gl, scene, camera, input.current);
    world.current = built;
    watch.current = createFpsWatch();
    lightened.current = false;
    onReady({
      snapshot(state, width) {
        return built.snapshot(state, width, journey.current);
      },
    });
    return () => {
      onReady(null);
      world.current = null;
      built.dispose();
    };
  }, [camera, gl, input, journey, onReady, scene]);

  useEffect(() => {
    if (ink) world.current?.drawArtwork(ink, shopName);
  }, [ink, shopName, camera, gl, scene]);

  useEffect(() => {
    world.current?.drawLabel(labelName);
  }, [labelName, camera, gl, scene]);

  useEffect(() => {
    for (const backdrop of backdrops) world.current?.loadBackdrop(backdrop.index, backdrop.src);
  }, [backdrops, camera, gl, scene]);

  // Priority 1: the world draws the frame itself, through its effects, so the renderer's own draw is switched off.
  useFrame((_, delta) => {
    world.current?.frame(journey.current, Math.min(delta, 0.1));
    if (keep || !watch.current?.frame(performance.now())) return;
    // Slow once: keep the scene and drop the costly part of its look. Slow again: the stills take over.
    if (lightened.current) return onSlow();
    lightened.current = true;
    world.current?.lighten();
    setDpr(1);
    watch.current = createFpsWatch();
  }, 1);

  // A change of the frame's size moves the view offset: place everything again even when nothing else changed.
  useEffect(() => {
    world.current?.frame(journey.current, 0);
  }, [journey, size]);

  return truckModel ? (
    <ModelBoundary>
      <Suspense fallback={null}>
        <TruckModel src={truckModel} world={world} />
      </Suspense>
    </ModelBoundary>
  ) : null;
}

/**
 * The stage's 3D scene: one WebGL context for the opening screen and the five beats. Loaded on demand (no SSR); it
 * draws only while `active`. The reflections every surface carries come from panels of light rendered once into an
 * environment map in the browser - a soft box overhead, a long strip for the streak on paint, tape and film, a warm
 * side panel and a cool one behind - so no image file is fetched for them.
 */
export default function StoryScene({ active, onFail, ...stage }: StorySceneProps) {
  return (
    <Canvas
      frameloop={active ? "always" : "never"}
      dpr={[1, 1.75]}
      camera={{ fov: FIELD_OF_VIEW, position: [0, 0.9, JOURNEY_START.camDist] }}
      flat
      shadows="percentage"
      gl={{ antialias: false, alpha: false, powerPreference: "high-performance", stencil: false }}
      onCreated={({ gl }) => {
        gl.domElement.addEventListener("webglcontextlost", onFail, { once: true });
      }}
      fallback={null}
      aria-hidden="true"
    >
      <Environment resolution={256} frames={1}>
        <color attach="background" args={["#0b0c0b"]} />
        <Lightformer
          form="rect"
          intensity={2.6}
          position={[0, 8, 2]}
          scale={[10, 8, 1]}
          rotation-x={Math.PI / 2}
        />
        <Lightformer
          form="rect"
          intensity={5}
          position={[-6, 4, 5]}
          scale={[1.2, 12, 1]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          color="#ffe9cf"
          intensity={1.4}
          position={[7, 2.5, 3]}
          scale={[5, 6, 1]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          color="#cfe0ff"
          intensity={2.2}
          position={[0, 4, -8]}
          scale={[14, 3, 1]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="ring"
          intensity={1.2}
          position={[4, 1, -6]}
          scale={2.5}
          target={[0, 0, 0]}
        />
      </Environment>
      <Stage {...stage} />
    </Canvas>
  );
}
