"use client";

import { FileText } from "lucide-react";
import { useState } from "react";

import { Label } from "@/components/ui/label";
import { cn } from "@/lib/cn";

import { cta } from "./cta";

import type { ComponentProps } from "react";

/**
 * A PDF from the visitor's machine: a button and the name of what was chosen. The browser's own file control speaks the
 * browser's language and takes no style, so it lies unseen over the button: it still opens, takes a dropped file, a key
 * and the focus.
 */
export function PdfField({
  id,
  label,
  error,
  onChange,
  ...input
}: Omit<ComponentProps<"input">, "id" | "type" | "accept" | "className"> & {
  id: string;
  label: string;
  error?: string | undefined;
}) {
  const [name, setName] = useState<string | null>(null);
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative flex flex-wrap items-center gap-x-4 gap-y-2">
        <input
          {...input}
          id={id}
          type="file"
          accept="application/pdf,.pdf"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(event) => {
            setName(event.target.files?.[0]?.name ?? null);
            onChange?.(event);
          }}
          className="peer absolute inset-0 size-full cursor-pointer opacity-0 disabled:cursor-default"
        />
        <span
          aria-hidden="true"
          className={cn(
            cta({ size: "row", look: "outline" }),
            "peer-hover:bg-bg-subtle peer-focus-visible:outline-ring peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-disabled:opacity-50",
          )}
        >
          <FileText className="size-4" />
          {name ? "Chọn tệp khác" : "Chọn tệp PDF"}
        </span>
        {name ? (
          <span aria-hidden="true" className="text-note min-w-0 break-all">
            {name}
          </span>
        ) : null}
      </div>
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-danger-ink text-note">
          {error}
        </p>
      ) : null}
    </div>
  );
}
