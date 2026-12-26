"use client";

import { Layers } from "lucide-react";
import { useState } from "react";

import { Alert } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { RadioGroup } from "@/components/ui/radio-group";

import {
  isDarkStock,
  takesBackground,
  type Background,
  type DesignDocument,
  type EditorState,
  type PrintAreaCode,
} from "../../engine";
import { ONE_INK_LABELS } from "../../ink-labels";
import { TOO_MANY_DRAWINGS } from "./add-drawing";
import { ArtworkGallery } from "./artwork-gallery";
import {
  applyBackground,
  applyBackgroundToAll,
  backgroundOfKind,
  isBackgroundKind,
  NO_BACKGROUND,
  pickPattern,
  type BackgroundKind,
} from "./background-actions";
import { ColorField } from "./color-field";
import { PatternControls } from "./pattern-controls";
import { RadioCard } from "./radio-card";
import { STUDIO_ANNOUNCEMENTS } from "./studio-announcer";
import { useDesignOneInk, useEditorState, useStudio } from "./studio-context";
import type { ArtworkChoice } from "./use-artwork-library";

const KINDS: readonly { kind: BackgroundKind; label: string }[] = [
  { kind: "none", label: "Không nền" },
  { kind: "color", label: "Màu" },
  { kind: "pattern", label: "Họa tiết" },
];

const NO_BACKGROUND_HINT =
  "In một mặt / hai mặt chỉ in trong khung nên không dùng nền. Muốn nền phủ thân ly, đổi sang in quấn quanh thân.";

/** The active surface's background (a stable reference for `useEditorState`). */
const activeBackground = (s: EditorState): Background =>
  s.document.surfaces[s.activeSurface]?.background ?? NO_BACKGROUND;

const showsAny = ({ surfaces }: DesignDocument, code: PrintAreaCode) =>
  surfaces[code]?.elements.some(({ hidden }) => !hidden) ?? false;

/**
 * The Nền tool's options for the active surface: none, one colour, or a pattern of the design library with its own
 * colours, size and angle. "Họa tiết" opens the library and changes nothing until a pattern is picked. A bag, with
 * several faces, can copy the background to all of them ("Áp dụng cho mọi mặt", one undo step). On kraft stock a
 * near-white colour is warned about.
 */
export function BackgroundToolPanel() {
  const services = useStudio();
  const { editor, surfaces, template, announce } = services;
  const code = useEditorState((s) => s.activeSurface);
  const readOnly = useEditorState((s) => s.readOnly);
  const background = useEditorState(activeBackground);
  const kraft = isDarkStock(template);
  // Owner decision 2026-12-21: a cup printed in frames (one or two sides) takes no background - only "Không nền".
  const layout = useEditorState((s) => s.document.print?.layout);
  const allowed = takesBackground(template, layout);
  // In one ink with no bare white, a plain ground would hide all that lies on it.
  const ink = useDesignOneInk();
  const hides = ink !== null && !ink.whiteStock;
  const covers = useEditorState((s) => hides && showsAny(s.document, code));
  const coversOther = useEditorState(
    (s) =>
      hides &&
      activeBackground(s).kind === "color" &&
      surfaces.order.some((other) => other !== code && showsAny(s.document, other)),
  );
  const set = (next: Background, session?: string) => applyBackground(editor, code, next, session);
  // The face whose library is open with no pattern picked yet, and the one a pick was refused on.
  const [browsing, setBrowsing] = useState<PrintAreaCode | null>(null);
  const [refused, setRefused] = useState<PrintAreaCode | null>(null);
  const kind = allowed && browsing === code ? "pattern" : background.kind;
  const pick = (choice: ArtworkChoice) => {
    const full = pickPattern(services, choice) === "too-large";
    setRefused(full ? code : null);
    if (!full) setBrowsing(null);
  };

  return (
    <div className="flex flex-col gap-4">
      <RadioGroup
        aria-label="Kiểu nền"
        value={kind}
        disabled={readOnly}
        onValueChange={(next) => {
          if (!isBackgroundKind(next)) return;
          setRefused(null);
          setBrowsing(next === "pattern" ? code : null);
          if (next !== "pattern") set(backgroundOfKind(next, background));
        }}
        className="gap-2"
      >
        {KINDS.map(({ kind: option, label }) => (
          <RadioCard
            key={option}
            value={option}
            chosen={option === kind}
            disabled={(!allowed && option !== "none") || (covers && option === "color")}
            className="flex px-3"
          >
            <span className="text-ink-primary text-sm font-medium">{label}</span>
          </RadioCard>
        ))}
      </RadioGroup>
      {allowed ? null : <p className="text-ink-secondary text-sm">{NO_BACKGROUND_HINT}</p>}
      {allowed && (covers || coversOther) ? (
        <p className="text-ink-secondary text-sm">{ONE_INK_LABELS.coveredGround}</p>
      ) : null}
      {kind === "color" && background.kind === "color" ? (
        <ColorField
          label="Màu nền"
          value={background.color}
          onChange={(color) => set({ kind: "color", color })}
          warnOnKraft={kraft}
        />
      ) : null}
      {background.kind === "pattern" ? (
        <PatternControls
          pattern={background}
          onChange={set}
          warnOnKraft={kraft}
          disabled={readOnly || !allowed}
        />
      ) : null}
      {kind === "pattern" && allowed ? (
        <>
          {refused === code ? (
            <div role="alert">
              <Alert tone="danger">{TOO_MANY_DRAWINGS}</Alert>
            </div>
          ) : null}
          <ArtworkGallery
            kind="BACKGROUND"
            onPick={pick}
            selectedKey={background.kind === "pattern" ? background.drawing : ""}
            disabled={readOnly}
          />
        </>
      ) : null}
      {surfaces.order.length > 1 ? (
        <Button
          type="button"
          variant="outline"
          className="min-h-11 justify-start rounded-[var(--r-md)] px-3"
          disabled={readOnly || coversOther}
          onClick={() => {
            applyBackgroundToAll(editor, background);
            announce(STUDIO_ANNOUNCEMENTS.backgroundAppliedToAll);
          }}
        >
          <Layers aria-hidden className="mr-1.5 size-4" />
          Áp dụng cho mọi mặt
        </Button>
      ) : null}
    </div>
  );
}
