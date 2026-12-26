"use client";

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

import { isDarkStock, isWhiteStock, takesPng } from "../../engine";
import { ONE_INK_LABELS as L } from "../../ink-labels";
import { BAR_HIT } from "./bar-controls";
import { ColorPopover } from "./bar-popovers";
import { printDesignInColour, printDesignInOneInk, setDesignInk } from "./one-ink-design-actions";
import { useEditorState, useStudio } from "./studio-context";

const ITEM = `h-9 rounded-[var(--r-md)] px-3 whitespace-nowrap ${BAR_HIT}`;

/**
 * "Số màu in": the whole design in its many colours, or in one ink of the customer's choice. Going back and forth loses
 * nothing: every part keeps the colours it had. Nothing where a picture in one ink could not be stored (it is a PNG).
 */
export function InkMode() {
  const services = useStudio();
  const { editor, template } = services;
  const color = useEditorState((s) => s.document.oneInk?.color);
  const readOnly = useEditorState((s) => s.readOnly);
  if (!takesPng(template)) return null;
  const choose = (mode: string) => {
    if (mode === "one") printDesignInOneInk(services);
    if (mode === "many") printDesignInColour({ editor });
  };
  return (
    <div className="flex shrink-0 items-center gap-2">
      <span className="text-ink-secondary text-xs whitespace-nowrap">{L.colours}</span>
      <ToggleGroup
        type="single"
        aria-label={L.colours}
        value={color ? "one" : "many"}
        disabled={readOnly}
        // A press on the pressed one would clear the group: it stays as it is.
        onValueChange={choose}
        variant="outline"
        spacing={1}
      >
        <ToggleGroupItem value="many" title={L.manyHint} className={ITEM}>
          {L.many}
        </ToggleGroupItem>
        <ToggleGroupItem value="one" title={L.oneHint} className={ITEM}>
          {L.one}
        </ToggleGroupItem>
      </ToggleGroup>
      {color ? (
        <ColorPopover
          label={L.ink}
          value={color}
          warnOnKraft={isDarkStock(template)}
          disabled={readOnly}
          forInk={{ whiteStock: isWhiteStock(template) }}
          onChange={(next) => setDesignInk({ editor }, next)}
        />
      ) : null}
    </div>
  );
}
