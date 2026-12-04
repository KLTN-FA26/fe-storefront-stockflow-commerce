"use client";

import { useEffect, useMemo, useState } from "react";

import { fontCss, type FontRegistry } from "../../engine";
import { within } from "./deadline";
import { useStudio, type FontLoadState } from "./studio-context";

/** Text that pulls in the Vietnamese subset of a face as well as the latin one. */
const SAMPLE_TEXT = "Tiếng Việt";
/** A face that has not loaded by then no longer holds the first paint back (it repaints on arrival). */
const FIRST_PAINT_WAIT_MS = 3000;

/** Size of the font string a face is requested with (any size loads the face). */
const REQUEST_PX = 16;
const STATE_RANK: Record<FontLoadState, number> = { ready: 0, loading: 1, error: 2 };

/** One face of a font: the font string `document.fonts.load` is asked for. */
type Face = { fontCode: string; css: string };

/** The face of `fontCode` in a style the layout asks for (italic only where the family ships it). */
export function faceOf(
  fonts: FontRegistry,
  fontCode: string,
  style: { bold: boolean; italic: boolean },
): Face | undefined {
  const font = fonts[fontCode];
  if (font === undefined) return undefined;
  // Only the first family: next/font appends a fallback face built on `local("Arial")`, which errors where Arial is
  // missing (Linux) and would fail the whole load although the real face is there.
  const family = font.family.split(",")[0]?.trim() || font.family;
  const css = fontCss(
    { family, bold: style.bold, italic: style.italic && font.italic },
    REQUEST_PX,
  );
  return { fontCode, css };
}

/** Faces as one `fontCode|css` line each, sorted and without repeats: a stable key to load by. */
export function facesKey(faces: readonly Face[]): string {
  return [...new Set(faces.map(({ fontCode, css }) => `${fontCode}|${css}`))].sort().join("\n");
}

const parseFaces = (key: string): Face[] =>
  key
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [fontCode = "", css = ""] = line.split("|");
      return { fontCode, css };
    });

/** The browser's font set, or `undefined` where there is none (a test DOM, node). */
export const fontSet = () => (typeof document === "undefined" ? undefined : document.fonts);

/**
 * Each font of `key` as far as its least loaded face (`settled` by font string): one failed face
 * is an error, one pending is loading.
 */
function statusByCode(key: string, settled: Readonly<Record<string, FontLoadState>>) {
  const byCode: Record<string, FontLoadState> = {};
  for (const { fontCode, css } of parseFaces(key)) {
    const state = settled[css] ?? "loading";
    const current = byCode[fontCode];
    if (current === undefined || STATE_RANK[state] > STATE_RANK[current]) byCode[fontCode] = state;
  }
  return byCode;
}

/** Asks the browser for one face: `ready` once it has loaded, `error` when it failed. */
const loadFace = (set: FontFaceSet, css: string) =>
  set.load(css, SAMPLE_TEXT).then<FontLoadState, FontLoadState>(
    () => "ready",
    () => "error",
  );

/**
 * The faces of `key` loaded the way the studio loads them, for a check run without it: answers
 * each font's state once every face has loaded or failed. With `deadlineMs`, a face that has not
 * answered by then is an error, so a stalled font file cannot hold the check. Without a font
 * loading API nothing is requested and nothing is reported, as in the studio.
 */
export async function settleFaces(
  key: string,
  deadlineMs?: number,
): Promise<Readonly<Record<string, FontLoadState>>> {
  const set = fontSet();
  if (set === undefined) return {};
  const settled: Record<string, FontLoadState> = {};
  await Promise.all(
    parseFaces(key).map(async ({ css }) => {
      const load = loadFace(set, css);
      settled[css] = await (deadlineMs === undefined ? load : within(load, deadlineMs, "error"));
    }),
  );
  return statusByCode(key, settled);
}

/**
 * Loads the faces of `key` (`facesKey`) and reports them per font code, for preflight and for the
 * font picker. The one loader of the studio: `useStudioFonts` (the faces the document's text
 * uses) and `useFontStatus` (the faces a picker lists) both read through it.
 *
 * `ready` turns true once the first set has loaded (or failed, or `FIRST_PAINT_WAIT_MS` passed),
 * so text is first drawn in its own font. Without a font loading API nothing is requested, so
 * nothing waits or reports.
 */
export function useFaceStates(key: string) {
  const [supported] = useState(() => fontSet() !== undefined);
  const [ready, setReady] = useState(!supported);
  /** Settled faces by their font string. */
  const [settled, setSettled] = useState<Readonly<Record<string, FontLoadState>>>({});

  useEffect(() => {
    const set = fontSet();
    if (set === undefined) return;
    const settle = (css: string, state: FontLoadState) =>
      setSettled((prev) => (prev[css] === state ? prev : { ...prev, [css]: state }));
    const loads = parseFaces(key).map(({ css }) =>
      loadFace(set, css).then((state) => settle(css, state)),
    );
    const timer = setTimeout(() => setReady(true), FIRST_PAINT_WAIT_MS);
    void Promise.all(loads).then(() => setReady(true));
    return () => clearTimeout(timer);
  }, [key]);

  const status = useMemo(
    (): Record<string, FontLoadState> => (supported ? statusByCode(key, settled) : {}),
    [key, settled, supported],
  );

  return { ready, status };
}

/**
 * The load state of the regular face of each font in `codes` (a code the registry lacks is left
 * out), asked of the browser through the studio's one font loader. A font turning `ready` repaints
 * every surface that uses it (`useStudioFonts` listens for `loadingdone`), so a text is never left
 * drawn in the fallback font. Pass `[]` to ask for nothing.
 */
export function useFontStatus(codes: readonly string[]): Readonly<Record<string, FontLoadState>> {
  const { fonts } = useStudio();
  const regular = { bold: false, italic: false };
  const key = facesKey(
    codes.flatMap((code) => {
      const face = faceOf(fonts, code, regular);
      return face ? [face] : [];
    }),
  );
  return useFaceStates(key).status;
}
