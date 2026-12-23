"use client";

import { SelectOption, TitledSelectContent } from "@/components/shared/TitledSelect";
import { Select, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

import { facePrinted, type PrintAreaCode } from "../../engine";
import { BAR_HIT } from "./bar-controls";
import { useEditorState, useStudio } from "./studio-context";
import { faceName } from "./face-name";
import { useFrameViews } from "./use-stage-view";

const UNPRINTED_SUFFIX = " (không in)";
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
      // A press on the pressed tab would clear the group: the side stays.
      onValueChange={(value) => value && editor.setFrameSide(Number(value))}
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
 * The print areas of the template ("Thân ly"; a bag's four faces), in template order, at the end
 * of the context bar. One face is only named; several are a "Mặt in" toggle group whose pressed
 * item is the editor's active surface. Below `xl` the group would not fit beside a text's fixed
 * controls (a bag's four faces take about 340 px of a 1024 px bar), so there it is a "Mặt in" list
 * naming the active face instead. The 3D view turns to the surface on its own when the active
 * surface changes (`ViewerHost`).
 */
export function SurfaceSwitcher() {
  const { editor, surfaces, template } = useStudio();
  const active = useEditorState((s) => s.activeSurface);
  const layout = useEditorState((s) => s.document.print?.layout);
  const cup = template.model.kind === "parametric-cup";
  const { views } = useFrameViews();
  const printed = (code: PrintAreaCode) => facePrinted(layout, code, cup);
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
  return (
    <>
      <ToggleGroup
        type="single"
        aria-label="Mặt in"
        value={active}
        // A press on the pressed face would clear the group: the active surface stays.
        onValueChange={choose}
        variant="outline"
        spacing={1}
        className="max-xl:hidden"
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
      <Select value={active} onValueChange={choose}>
        <SelectTrigger
          aria-label="Mặt in"
          className={`rounded-[var(--r-md)] data-[size=default]:h-9 xl:hidden ${BAR_HIT}`}
        >
          <SelectValue />
        </SelectTrigger>
        <TitledSelectContent title="Mặt in">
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
