"use client";

import { useRef } from "react";

import { SelectOption, TitledSelectContent } from "@/components/shared/TitledSelect";
import { Select, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/cn";

import { facePrinted, type PrintAreaCode } from "../../engine";
import { BAR_HIT } from "./bar-controls";
import { faceName } from "./face-name";
import { useEditorState, useStudio } from "./studio-context";
import { useBarOverflowContext } from "./use-bar-overflow";
import { useFrameViews } from "./use-stage-view";

const UNPRINTED_SUFFIX = " (không in)";
/** More faces than this need the room of a wider window beside a text's controls. */
const FEW_FACES = 4;
/** A cup printed on two sides: the stage shows one frame at a time, a tab each (owner decision 2026-12-21). */
const SIDE_NAMES = ["Mặt trước", "Mặt sau"] as const;

/** "Mặt trước" / "Mặt sau" of a cup printed on two sides, in place of the body's name: which frame the stage shows. */
function FrameSideTabs() {
  const { editor } = useStudio();
  const side = useEditorState((s) => s.frameSide);
  const { views } = useFrameViews();
  const current = Math.min(side, views.length - 1);
  return (
    <ToggleGroup
      type="single"
      aria-label="Mặt in của ly"
      value={String(current)}
      onValueChange={(value) => {
        // A press on the pressed tab would clear the group: the side stays.
        if (!value) return;
        editor.setFrameSide(Number(value));
        // Pointed at on the other side: what is added next belongs to the one that is shown.
        editor.setTarget(null);
      }}
      variant="outline"
      spacing={1}
    >
      {views.map((_, index) => (
        <ToggleGroupItem
          key={SIDE_NAMES[index] ?? index}
          value={String(index)}
          className={`h-9 rounded-[var(--r-md)] px-3 whitespace-nowrap ${BAR_HIT}`}
        >
          {SIDE_NAMES[index] ?? `Mặt ${index + 1}`}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

/**
 * The print areas of the template ("Thân ly"; a bag's four faces, a box's six), in template order,
 * at the end of the context bar. One face is only named; several are a "Mặt in" toggle group whose
 * pressed item is the editor's active surface. Below `xl` the group would not fit beside a text's
 * fixed controls (a bag's four faces take about 340 px of a 1024 px bar), so there it is a "Mặt in"
 * list naming the active face instead, and so it is in any window while the controls of what is
 * selected need the room; a box's six take a third more, and with "(không in)" behind five of them
 * no window is wide enough. The 3D view turns to the surface on its own when the active surface
 * changes (`ViewerHost`).
 */
export function SurfaceSwitcher() {
  const { editor, surfaces, template } = useStudio();
  const active = useEditorState((s) => s.activeSurface);
  const layout = useEditorState((s) => s.document.print?.layout);
  const { views } = useFrameViews();
  const { crowded } = useBarOverflowContext();
  const row = useRef<HTMLDivElement>(null);
  const printed = (code: PrintAreaCode) => facePrinted(layout, code, template.model.kind);
  // A face the layout leaves out keeps its tab (content left there from another layout can still be removed), marked.
  const nameOf = (code: PrintAreaCode) =>
    `${faceName(template.printAreas, surfaces.order, code)}${printed(code) ? "" : UNPRINTED_SUFFIX}`;

  if (surfaces.order.length === 1 && views.length > 1) return <FrameSideTabs />;
  if (surfaces.order.length === 1) {
    return (
      <span className="text-ink-primary px-2 text-sm font-medium whitespace-nowrap">
        {nameOf(surfaces.order[0]!)}
      </span>
    );
  }
  const choose = (code: string) => code && editor.setActiveSurface(code as PrintAreaCode);
  const few = surfaces.order.length <= FEW_FACES;
  const inRow = !crowded && (few || surfaces.order.every(printed));
  // Another face drops the selection, so the list just used may be the row again: the focus goes on there.
  const focusRow = (event: Event) => {
    const face = row.current?.querySelector<HTMLElement>('[data-state="on"]');
    if (!face?.getClientRects().length) return;
    event.preventDefault();
    face.focus();
  };
  return (
    <>
      {inRow ? (
        <ToggleGroup
          ref={row}
          type="single"
          aria-label="Mặt in"
          value={active}
          // A press on the pressed face would clear the group: the active surface stays.
          onValueChange={choose}
          variant="outline"
          spacing={1}
          className={few ? "max-xl:hidden" : "max-2xl:hidden"}
        >
          {surfaces.order.map((code) => (
            <ToggleGroupItem
              key={code}
              value={code}
              className={`h-9 rounded-[var(--r-md)] px-3 whitespace-nowrap ${BAR_HIT}`}
            >
              {nameOf(code)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      ) : null}
      <Select value={active} onValueChange={choose}>
        <SelectTrigger
          aria-label="Mặt in"
          className={cn(
            "rounded-[var(--r-md)] data-[size=default]:h-9",
            BAR_HIT,
            inRow && (few ? "xl:hidden" : "2xl:hidden"),
          )}
        >
          <SelectValue />
        </SelectTrigger>
        <TitledSelectContent title="Mặt in" onCloseAutoFocus={focusRow}>
          {surfaces.order.map((code) => (
            <SelectOption key={code} value={code} className="min-h-11">
              {nameOf(code)}
            </SelectOption>
          ))}
        </TitledSelectContent>
      </Select>
    </>
  );
}
