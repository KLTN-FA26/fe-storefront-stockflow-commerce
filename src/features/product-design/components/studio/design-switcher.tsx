"use client";

import { Check, ChevronsUpDown } from "lucide-react";
import { useId, useState } from "react";

import { STORE_ROUTES } from "@/constants";
import { cn } from "@/lib/cn";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

import { DESIGN_STATUS_META } from "../../lifecycle";
import { useProjectDesigns } from "../../project-queries";
import { useStudio } from "./studio-context";
import { useLeaveGuard } from "./use-leave-guard";

/**
 * The design's name for a design in a project: a combobox of the project's designs, picking one
 * opens it in the studio (asking first while an edit is not stored, like the links beside it).
 */
export function DesignSwitcher({ projectId, unsaved }: { projectId: string; unsaved: boolean }) {
  const { design } = useStudio();
  const [open, setOpen] = useState(false);
  const listId = useId();
  const designs = useProjectDesigns(projectId);
  const { leave, dialog } = useLeaveGuard(unsaved);

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <h1 className="max-w-80 min-w-0">
          <PopoverTrigger asChild>
            <button
              type="button"
              role="combobox"
              aria-expanded={open}
              aria-controls={listId}
              aria-label={`Thiết kế: ${design.name}. Chọn thiết kế khác trong dự án`}
              title={design.name}
              className="text-ink-primary hover:bg-bg-subtle focus-visible:ring-accent inline-flex min-h-11 max-w-full min-w-0 items-center gap-1 rounded-[var(--r-md)] px-2 text-base font-semibold outline-none focus-visible:ring-2"
            >
              <span className="truncate">{design.name}</span>
              <ChevronsUpDown aria-hidden className="text-ink-tertiary size-4 shrink-0" />
            </button>
          </PopoverTrigger>
        </h1>
        <PopoverContent
          id={listId}
          align="start"
          className="border-border-default bg-bg-surface text-ink-primary w-80 p-1 shadow-md"
        >
          <Command className="bg-bg-surface text-ink-primary">
            <CommandInput placeholder="Tìm thiết kế trong dự án..." />
            <CommandList>
              <CommandEmpty className="text-ink-secondary">
                {designs.isPending ? "Đang tải..." : "Không tìm thấy."}
              </CommandEmpty>
              <CommandGroup heading={design.project?.name ?? "Dự án"}>
                {(designs.data ?? []).map((item) => (
                  <CommandItem
                    key={item.id}
                    // Two designs may share a name: the id keeps items apart, the name is searched.
                    value={item.id}
                    keywords={[item.name]}
                    className="text-ink-primary data-selected:bg-bg-muted min-h-11"
                    onSelect={() => {
                      setOpen(false);
                      if (item.id !== design.id) leave(STORE_ROUTES.design.detail(item.id));
                    }}
                  >
                    <Check
                      aria-hidden
                      className={cn("size-4 shrink-0", item.id !== design.id && "invisible")}
                    />
                    <span className="min-w-0 flex-1 truncate">{item.name}</span>
                    <span className="text-ink-tertiary shrink-0 text-xs">
                      {DESIGN_STATUS_META[item.status].label}
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      {dialog}
    </>
  );
}
