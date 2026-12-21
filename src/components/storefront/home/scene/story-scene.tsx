"use client";

import { useEffect, useRef, type RefObject } from "react";
import { Environment, Lightformer } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { SRGBColorSpace, type PerspectiveCamera } from "three";

import { createFpsWatch } from "../stage/fps-watch";
import { JOURNEY_START, type Journey } from "../stage/journey";

import { createStageWorld, type StageInput, type StageWorld } from "./stage-world";

export type { StageInput } from "./stage-world";

const FIELD_OF_VIEW = 28;

export interface SceneApi {
  /** A 16:10 picture of the scene at the given state, as a data URL (see `StageWorld.snapshot`). */
  snapshot(state: Journey, width: number): string;
}

export interface StorySceneProps {
  /** Written by the stage's timeline and its drag pad, read here every frame: refs, so no render takes part. */
  journey: RefObject<Journey>;
  input: RefObject<StageInput>;
  ink: string;
  shopName: string;
  /** The text on the carton's label: the shop's name, or the default when nothing was typed. */
  labelName: string;
  /** False while the stage is off screen or the tab is hidden: nothing is drawn. */
  active: boolean;
  /** Leave the frame-rate watch off (captures, diagnosis). */
  keep: boolean;
  /** Called with the scene once it can draw, and with null when it goes. */
  onReady(api: SceneApi | null): void;
  onSlow(): void;
  onFail(): void;
}

function Stage({
  journey,
  input,
  ink,
  shopName,
  labelName,
  keep,
  onReady,
  onSlow,
}: Omit<StorySceneProps, "active" | "onFail">) {
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  const camera = useThree((state) => state.camera) as PerspectiveCamera;
  const size = useThree((state) => state.size);
  const world = useRef<StageWorld | null>(null);
  const watch = useRef<ReturnType<typeof createFpsWatch> | null>(null);

  useEffect(() => {
    const built = createStageWorld(gl, scene, camera, input.current);
    world.current = built;
    watch.current = createFpsWatch();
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

  useFrame((_, delta) => {
    world.current?.frame(journey.current, Math.min(delta, 0.1));
    if (!keep && watch.current?.frame(performance.now())) onSlow();
  });

  // A change of the frame's size moves the view offset: place everything again even when nothing else changed.
  useEffect(() => {
    world.current?.frame(journey.current, 0);
  }, [journey, size]);

  return null;
}

/**
 * The stage's 3D scene: one WebGL context for the opening screen and the five beats. Loaded on demand (no SSR); it
 * draws only while `active`. Light comes from three panels rendered into an environment map in the browser - no file
 * is fetched.
 */
export default function StoryScene({ active, onFail, ...stage }: StorySceneProps) {
  return (
    <Canvas
      frameloop={active ? "always" : "never"}
      dpr={[1, 1.75]}
      camera={{ fov: FIELD_OF_VIEW, position: [0, 0.9, JOURNEY_START.camDist] }}
      flat
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      onCreated={({ gl }) => {
        gl.outputColorSpace = SRGBColorSpace;
        gl.domElement.addEventListener("webglcontextlost", onFail, { once: true });
      }}
      fallback={null}
      aria-hidden="true"
    >
      <ambientLight intensity={0.3} />
      <directionalLight position={[-4, 6, 5]} intensity={1.25} />
      <directionalLight position={[5, 2, -4]} intensity={0.35} />
      <Environment resolution={256} frames={1} environmentIntensity={0.6}>
        <Lightformer
          form="rect"
          intensity={3.2}
          position={[-5, 6, 4]}
          scale={[9, 9, 1]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.1}
          position={[6, 2, 3]}
          scale={[5, 8, 1]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.6}
          position={[0, 5, -7]}
          scale={[12, 4, 1]}
          target={[0, 0, 0]}
        />
      </Environment>
      <Stage {...stage} />
    </Canvas>
  );
}
