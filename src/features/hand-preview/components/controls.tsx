import { RotateCw } from "lucide-react";
import { useId } from "react";

import { Toggle } from "@/components/ui/toggle";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

/** A small, a usual and a large adult hand; the thing's size on the screen follows from it. */
const SIZES = { S: 0.92, M: 1, L: 1.08 } as const;

type Props = {
  onSize: (size: number) => void;
  onAuto: (auto: boolean) => void;
};

/** The few controls over the camera's picture. */
export function Controls({ onSize, onAuto }: Props) {
  const label = useId();
  return (
    <div className="bg-bg-surface text-ink-primary pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-2 rounded-[var(--r-xl)] p-2 shadow-[var(--sh-md)]">
      <span id={label} className="text-ink-secondary pl-2 text-sm">
        Cỡ tay
      </span>
      <ToggleGroup
        type="single"
        defaultValue="M"
        onValueChange={(name) => {
          if (name in SIZES) onSize(SIZES[name as keyof typeof SIZES]);
        }}
        aria-labelledby={label}
      >
        {Object.keys(SIZES).map((name) => (
          <ToggleGroupItem key={name} value={name} className="size-11">
            {name}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <Toggle onPressedChange={onAuto} className="h-11 px-4">
        <RotateCw aria-hidden /> Tự xoay
      </Toggle>
    </div>
  );
}
