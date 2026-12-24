"use client";

import { ArrowDown, ArrowUp, ChevronRight, Eye, EyeOff, Lock, LockOpen } from "lucide-react";
import { useId, useState, type KeyboardEvent } from "react";

import { cn } from "@/lib/cn";

import { groupIdOf, updateElements } from "../../engine";
import { restackLayer } from "./element-actions";
import { surfaceElements } from "./layer-labels";
import { layerRows, type LayerRow } from "./layer-rows";
import { useEditorState, useStudio } from "./studio-context";
import { StudioIconButton } from "./studio-icon-button";
import { useShortcutRunner } from "./use-studio-shortcuts";

/**
 * The Layers panel, the accessible view of the stage (spec §6.4): a listbox of the active
 * surface's elements, topmost first, a group of texts as one line that opens into its texts (its chevron, or the right
 * and left arrows). The selected option is the editor's selection; arrows,
 * Home and End move it, Enter starts editing a text (`onEditText`), Delete removes it, and the
 * studio's command shortcuts (Ctrl+Z, Ctrl+D, Ctrl+] / Ctrl+[) work here too. Beside each option,
 * a group named after it holds "Ẩn"/"Hiện", "Khóa"/"Mở khóa", "Đưa lên" and "Đưa xuống" (the
 * keyboard way to reorder). The buttons sit outside the listbox, which may only own options; only
 * the selected row's buttons are tab stops.
 */
export function LayersPanel({ onEditText }: { onEditText?: (id: string) => void }) {
  const { editor } = useStudio();
  const code = useEditorState((s) => s.activeSurface);
  const elements = useEditorState(surfaceElements);
  const selectedId = useEditorState((s) => s.selectedId);
  const groupSelected = useEditorState((s) => s.groupSelected);
  const readOnly = useEditorState((s) => s.readOnly);
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set());
  const run = useShortcutRunner();
  const baseId = useId();

  const rows = layerRows(elements, { selectedId, groupSelected }, open);
  const optionId = (key: string) => `${baseId}-${key}`;
  const position = rows.findIndex((row) => row.selected);
  const current = rows[position];

  if (rows.length === 0) {
    return <p className="text-ink-tertiary text-sm">Mặt này chưa có phần tử nào.</p>;
  }

  const select = (row: LayerRow | undefined) => {
    if (row) editor.select(row.id, { group: row.group });
  };
  const selectRow = (at: number) => {
    const row = rows[Math.max(0, Math.min(at, rows.length - 1))];
    select(row);
    if (row) document.getElementById(optionId(row.key))?.scrollIntoView?.({ block: "nearest" });
  };
  /** Opens or closes the group of `row`; closing it from one of its texts selects the group. */
  const setGroupOpen = (row: LayerRow, shown: boolean) => {
    const groupId = groupIdOf(row.elements[0]);
    if (groupId === undefined) return;
    setOpen((before) => {
      const next = new Set(before);
      if (shown) next.add(groupId);
      else next.delete(groupId);
      return next;
    });
    if (!shown && elements.some((el) => el.id === selectedId && groupIdOf(el) === groupId))
      editor.select(selectedId, { group: true });
  };
  const toggle = (row: LayerRow, key: "hidden" | "locked") => {
    const patch = key === "hidden" ? { hidden: !row.hidden } : { locked: !row.locked };
    editor.apply((doc) =>
      updateElements(doc, code, new Map(row.elements.map(({ id }) => [id, patch]))),
    );
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const moves: Record<string, number> = {
      ArrowDown: position < 0 ? 0 : position + 1,
      ArrowUp: position < 0 ? 0 : position - 1,
      Home: 0,
      End: rows.length - 1,
    };
    const to = moves[event.key];
    const plain = !event.ctrlKey && !event.metaKey && !event.altKey;
    if (to !== undefined && plain) {
      selectRow(to);
    } else if (plain && event.key === "ArrowRight" && current?.open === false) {
      setGroupOpen(current, true);
    } else if (plain && event.key === "ArrowLeft" && (current?.open || current?.nested)) {
      setGroupOpen(current, false);
    } else if (event.key === "Enter") {
      const selected = current?.elements[0];
      if (selected?.type === "text" && !readOnly) onEditText?.(selected.id);
    } else if (!run(event)) {
      return;
    }
    event.preventDefault();
  };

  return (
    <div className="flex min-w-0 gap-1">
      <div
        role="listbox"
        aria-label="Lớp"
        tabIndex={0}
        aria-activedescendant={current ? optionId(current.key) : undefined}
        onKeyDown={onKeyDown}
        className="focus-visible:ring-accent min-w-0 flex-1 rounded-[var(--r-md)] outline-none focus-visible:ring-2"
      >
        {rows.map((row) => (
          <div
            key={row.key}
            id={optionId(row.key)}
            role="option"
            aria-selected={row.selected}
            onClick={() => select(row)}
            className={cn(
              "text-ink-primary flex h-11 cursor-pointer items-center gap-2 rounded-[var(--r-md)] px-3 text-sm",
              "hover:bg-bg-subtle aria-selected:bg-bg-muted aria-selected:font-medium",
              row.nested && "pl-9",
              row.hidden && "text-ink-tertiary",
            )}
          >
            {row.open === undefined ? null : (
              // For the mouse; the arrow keys open and close a group from the list itself.
              <span
                data-layer-toggle=""
                className="-ml-2 grid size-9 shrink-0 place-items-center"
                onClick={(event) => {
                  event.stopPropagation();
                  setGroupOpen(row, !row.open);
                }}
              >
                <ChevronRight
                  aria-hidden
                  className={cn("size-4 transition-transform", row.open && "rotate-90")}
                />
              </span>
            )}
            <span className="min-w-0 flex-1 truncate">
              {row.label}
              {row.open === undefined ? null : (
                <span className="sr-only">
                  {row.open ? ", đang mở, mũi tên trái để gập" : ", mũi tên phải để mở"}
                </span>
              )}
            </span>
            {row.hidden ? <EyeOff aria-hidden className="size-4 shrink-0" /> : null}
            {row.locked ? <Lock aria-hidden className="size-4 shrink-0" /> : null}
          </div>
        ))}
      </div>
      <div className="flex shrink-0 flex-col">
        {rows.map((row) => (
          <div
            key={row.key}
            role="group"
            aria-label={row.label}
            className={cn(
              "flex h-11 items-center",
              row.selected && "bg-bg-muted rounded-[var(--r-md)]",
            )}
          >
            <StudioIconButton
              label={row.hidden ? "Hiện" : "Ẩn"}
              tabIndex={row.selected ? 0 : -1}
              disabled={readOnly}
              onClick={() => toggle(row, "hidden")}
            >
              {row.hidden ? <Eye aria-hidden /> : <EyeOff aria-hidden />}
            </StudioIconButton>
            <StudioIconButton
              label={row.locked ? "Mở khóa" : "Khóa"}
              tabIndex={row.selected ? 0 : -1}
              disabled={readOnly}
              onClick={() => toggle(row, "locked")}
            >
              {row.locked ? <LockOpen aria-hidden /> : <Lock aria-hidden />}
            </StudioIconButton>
            <StudioIconButton
              label="Đưa lên"
              tabIndex={row.selected ? 0 : -1}
              disabled={readOnly || row.top}
              onClick={() => restackLayer(editor, code, row.id, 1, row.group)}
            >
              <ArrowUp aria-hidden />
            </StudioIconButton>
            <StudioIconButton
              label="Đưa xuống"
              tabIndex={row.selected ? 0 : -1}
              disabled={readOnly || row.bottom}
              onClick={() => restackLayer(editor, code, row.id, -1, row.group)}
            >
              <ArrowDown aria-hidden />
            </StudioIconButton>
          </div>
        ))}
      </div>
    </div>
  );
}
