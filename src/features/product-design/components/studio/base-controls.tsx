"use client";

import { useId } from "react";

import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { RadioGroup } from "@/components/ui/radio-group";

import { BASE_SHAPES, isDarkStock, type BaseShape, type ShapeElement } from "../../engine";
import { BASE_SHAPE_LABELS } from "../../engine/export/brief/describe";
import { BarPopover, ColorPopover } from "./bar-popovers";
import { RadioCard } from "./radio-card";
import { baseChoice, setShapeBase } from "./shape-actions";
import { useEditorState, useStudio } from "./studio-context";

const isBaseShape = (value: string): value is BaseShape =>
  (BASE_SHAPES as readonly string[]).includes(value);

/**
 * "Miếng lót": a plain shape under the drawing, off until ticked; ticked, its colour and its form. Its colour is one
 * more ink, so where the print method takes no more the tick is closed and says why.
 */
export function BaseControls({ element }: { element: ShapeElement }) {
  const services = useStudio();
  const { editor, template } = services;
  // Read again with the document: the colours left change with every element.
  useEditorState((s) => s.document);
  const id = useId();
  const reasonId = useId();
  const { base, locked } = element;
  const choice = base ? null : baseChoice(services, element);
  const reason = choice && "reason" in choice ? choice.reason : null;

  return (
    <>
      <span title={reason ?? undefined} className="shrink-0">
        <Label
          htmlFor={id}
          className="text-ink-primary flex h-11 cursor-pointer items-center gap-2 text-xs whitespace-nowrap has-disabled:cursor-not-allowed has-disabled:opacity-50"
        >
          <Checkbox
            id={id}
            checked={base !== undefined}
            disabled={locked || reason !== null}
            aria-describedby={reason ? reasonId : undefined}
            onCheckedChange={(on) => {
              if (on !== true) setShapeBase(editor, element.id, undefined);
              else if (choice && "color" in choice)
                setShapeBase(editor, element.id, { shape: "circle", color: choice.color });
            }}
          />
          Miếng lót
        </Label>
      </span>
      {reason ? (
        <span id={reasonId} className="text-ink-secondary shrink-0 text-xs whitespace-nowrap">
          {reason}
        </span>
      ) : null}
      {base ? (
        <>
          <ColorPopover
            label="Màu miếng lót"
            value={base.color}
            warnOnKraft={isDarkStock(template)}
            disabled={locked}
            onChange={(color) => setShapeBase(editor, element.id, { ...base, color })}
          />
          <BarPopover
            label={`Dạng miếng lót, ${BASE_SHAPE_LABELS[base.shape]}`}
            face={<span className="text-xs">{BASE_SHAPE_LABELS[base.shape]}</span>}
            disabled={locked}
            className="w-64"
          >
            <RadioGroup
              aria-label="Dạng miếng lót"
              value={base.shape}
              onValueChange={(shape) => {
                if (isBaseShape(shape)) setShapeBase(editor, element.id, { ...base, shape });
              }}
              className="grid-cols-2 gap-2"
            >
              {BASE_SHAPES.map((shape) => (
                <RadioCard
                  key={shape}
                  value={shape}
                  chosen={shape === base.shape}
                  className="flex items-center px-3 text-sm"
                >
                  {BASE_SHAPE_LABELS[shape]}
                </RadioCard>
              ))}
            </RadioGroup>
          </BarPopover>
        </>
      ) : null}
    </>
  );
}
