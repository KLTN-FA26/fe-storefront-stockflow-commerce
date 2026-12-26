"use client";

import {
  Expand,
  Focus,
  Hand,
  Package,
  PackageOpen,
  PanelRightClose,
  Rotate3d,
  UnfoldHorizontal,
  ZoomIn,
  ZoomOut,
  type LucideIcon,
} from "lucide-react";
import { useRef, useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Toggle } from "@/components/ui/toggle";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/cn";

import type { LidState, ZoomRoom } from "../../engine";
import { StudioIconButton } from "./studio-icon-button";

/** One press of − or + changes the product's size on screen by this much, as in the drawing. */
const ZOOM_STEP = 1.25;

/** Selectors the stage area uses to move focus between the button that hides the view and the one that shows it. */
export const PREVIEW_HIDE_SELECTOR = "[data-preview-hide]";
export const PREVIEW_SHOW_SELECTOR = "[data-preview-show]";
/** Marks the button that lays the product flat and the one that folds it back: one takes the focus from the other. */
export const FOLD_ATTRIBUTE = { "data-preview-fold": "" } as const;
export const FOLD_SELECTOR = "[data-preview-fold]";

/** What the pointer does on the view, in a line over its strip. */
export function ViewerHint({ children }: { children: ReactNode }) {
  return <p className="text-ink-tertiary shrink-0 px-3 py-1 text-center text-xs">{children}</p>;
}

/**
 * The strip under the product, in line with the one under the drawing: what works on the view, and at its `end` what
 * works on the panel, last "Ẩn 3D" while the customer may hide it (`onHide`).
 */
export function ViewerStrip({
  children,
  end,
  onHide,
}: {
  children?: ReactNode;
  end?: ReactNode;
  onHide?: (() => void) | undefined;
}) {
  return (
    <div className="border-border-default @container flex shrink-0 items-center border-t px-2 py-1">
      {children}
      <div className="ml-auto flex items-center">
        {end}
        {onHide ? (
          <StudioIconButton label="Ẩn 3D" data-preview-hide="" onClick={onHide}>
            <PanelRightClose aria-hidden />
          </StudioIconButton>
        ) : null}
      </div>
    </div>
  );
}

/** From what width of the strip a control shows its words. */
const WORDS = {
  sm: { icon: "@sm:mr-1.5", text: "@sm:inline" },
  md: { icon: "@md:mr-1.5", text: "@md:inline" },
  "30rem": { icon: "@min-[30rem]:mr-1.5", text: "@min-[30rem]:inline" },
  lg: { icon: "@lg:mr-1.5", text: "@lg:inline" },
  xl: { icon: "@xl:mr-1.5", text: "@xl:inline" },
  "2xl": { icon: "@2xl:mr-1.5", text: "@2xl:inline" },
  "3xl": { icon: "@3xl:mr-1.5", text: "@3xl:inline" },
} as const;
type Width = keyof typeof WORDS;

/**
 * From what width on each control has its words, with what stands beside it: holding the product first, then the rarer
 * ones (the lid, the faces laid flat), and "Nhìn thẳng", whose icon says enough, last.
 */
function wordsOf(is: { held: boolean; lid: boolean; faces: boolean }): {
  hold: Width;
  rare: Width;
  home: Width;
} {
  if (is.lid) return { hold: "xl", rare: is.held ? "2xl" : "lg", home: is.held ? "3xl" : "xl" };
  if (is.faces) return { hold: "30rem", rare: is.held ? "xl" : "md", home: is.held ? "2xl" : "lg" };
  return { hold: "md", rare: "md", home: is.held ? "lg" : "sm" };
}

/** A control with its words where the strip is as wide as `wordsFrom`; else its icon, the words in a tooltip. */
export function WordedControl({
  label,
  icon: Icon,
  onClick,
  wordsFrom = "sm",
  ...rest
}: {
  label: string;
  icon: LucideIcon;
  onClick: () => void;
  wordsFrom?: Width;
}) {
  const words = useRef<HTMLSpanElement>(null);
  const [isTipOpen, setTipOpen] = useState(false);
  return (
    <Tooltip
      open={isTipOpen}
      // Words that are there to be read need no tooltip saying them again.
      onOpenChange={(open) => setTipOpen(open && words.current?.offsetParent === null)}
    >
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          aria-label={label}
          className="min-h-11 min-w-11 rounded-[var(--r-md)] px-3"
          onClick={onClick}
          {...rest}
        >
          <Icon aria-hidden className={cn("size-4", WORDS[wordsFrom].icon)} />
          <span ref={words} className={cn("hidden", WORDS[wordsFrom].text)}>
            {label}
          </span>
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

/**
 * The 3D view's strip: smaller, larger, the whole product from the front, the lid of a box that has one, the faces of
 * a product with several laid flat, the product in the customer's hand, turning by itself, full screen.
 */
export function ViewerControls({
  room,
  onZoom,
  onHome,
  lid,
  onLid,
  onUnfold,
  onHold,
  autoRotate,
  onAutoRotate,
  fullscreen,
  onFullscreen,
  onHide,
}: {
  room: ZoomRoom;
  onZoom: (factor: number) => void;
  onHome: () => void;
  lid: LidState;
  onLid: (open: boolean) => void;
  /** Lays the product flat; absent for one of a single face, which the drawing shows flat already. */
  onUnfold?: (() => void) | undefined;
  /** Shows the product in the customer's hand; absent where nothing can. */
  onHold?: (() => void) | undefined;
  autoRotate: boolean;
  onAutoRotate: (on: boolean) => void;
  fullscreen: boolean;
  onFullscreen: () => void;
  onHide?: (() => void) | undefined;
}) {
  const words = wordsOf({ held: !!onHold, lid: lid.present, faces: !!onUnfold });
  const end = (
    <>
      <Tooltip>
        <TooltipTrigger asChild>
          <Toggle
            aria-label="Tự xoay"
            pressed={autoRotate}
            onPressedChange={onAutoRotate}
            className="size-11 rounded-[var(--r-md)]"
          >
            <Rotate3d aria-hidden />
          </Toggle>
        </TooltipTrigger>
        <TooltipContent>Tự xoay</TooltipContent>
      </Tooltip>
      <StudioIconButton label="Toàn màn hình" aria-pressed={fullscreen} onClick={onFullscreen}>
        <Expand aria-hidden />
      </StudioIconButton>
    </>
  );
  return (
    <ViewerStrip end={end} onHide={onHide}>
      <StudioIconButton
        label="Thu nhỏ sản phẩm"
        disabled={!room.out}
        onClick={() => onZoom(1 / ZOOM_STEP)}
      >
        <ZoomOut aria-hidden />
      </StudioIconButton>
      <StudioIconButton
        label="Phóng to sản phẩm"
        disabled={!room.in}
        onClick={() => onZoom(ZOOM_STEP)}
      >
        <ZoomIn aria-hidden />
      </StudioIconButton>
      <WordedControl label="Nhìn thẳng" icon={Focus} onClick={onHome} wordsFrom={words.home} />
      {lid.present ? (
        <WordedControl
          wordsFrom={words.rare}
          label={lid.open ? "Đóng nắp" : "Mở nắp"}
          icon={lid.open ? Package : PackageOpen}
          onClick={() => onLid(!lid.open)}
        />
      ) : null}
      {onUnfold ? (
        <WordedControl
          label="Trải phẳng"
          icon={UnfoldHorizontal}
          onClick={onUnfold}
          wordsFrom={words.rare}
          {...FOLD_ATTRIBUTE}
        />
      ) : null}
      {onHold ? (
        <WordedControl
          label="Cầm thử trên tay"
          icon={Hand}
          onClick={onHold}
          wordsFrom={words.hold}
        />
      ) : null}
    </ViewerStrip>
  );
}

/** Brings the 3D view back beside the drawing, from the corner where its own button was. */
export function PreviewPill({ onShow }: { onShow: () => void }) {
  return (
    <Button
      type="button"
      variant="outline"
      data-preview-show=""
      onClick={onShow}
      className="bg-bg-surface text-ink-primary focus-visible:ring-accent absolute right-3 bottom-1 z-10 min-h-11 rounded-full px-4 text-sm font-semibold focus-visible:ring-2"
    >
      Hiện 3D
    </Button>
  );
}
