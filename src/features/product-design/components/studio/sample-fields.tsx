"use client";

import { useEffect, useId, useRef, type RefObject } from "react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { MAX_LINE_CHARS, MAX_NAME_CHARS } from "./samples-store";
import { SampleLogoField } from "./sample-logo";
import { useSampleActions, useSamplesState, useSamplesStore } from "./samples-context";

const FIELDS = [
  { word: "name", label: "Tên quán", placeholder: "Nhập tên quán", most: MAX_NAME_CHARS },
  { word: "line", label: "Dòng nhỏ", placeholder: "Cà phê · trà · bánh", most: MAX_LINE_CHARS },
] as const;

/** What the samples say: the name of the shop, a small line under it, its logo. The design follows every letter. */
export function SampleFields() {
  const words = useSamplesState((state) => state.words);
  const { say } = useSampleActions();
  const id = useId();
  const nameRef = useRef<HTMLInputElement>(null);
  useAskedName(nameRef);
  return (
    <div className="border-border-default divide-border-default divide-y overflow-hidden rounded-[var(--r-md)] border">
      {FIELDS.map(({ word, label, placeholder, most }) => (
        <div
          key={word}
          className="focus-within:ring-accent flex items-center pl-3 focus-within:ring-2 focus-within:ring-inset"
        >
          <Label
            htmlFor={`${id}-${word}`}
            className="text-ink-secondary w-19 shrink-0 text-sm font-normal"
          >
            {label}
          </Label>
          <Input
            {...(word === "name" ? { ref: nameRef } : {})}
            id={`${id}-${word}`}
            value={words[word]}
            maxLength={most}
            placeholder={placeholder}
            autoComplete="off"
            onChange={(event) => say({ [word]: event.target.value })}
            className="h-11 flex-1 border-0 bg-transparent px-2 focus-visible:ring-0 dark:bg-transparent"
          />
        </div>
      ))}
      <SampleLogoField />
    </div>
  );
}

/** Takes the focus to the name when a sample was picked elsewhere and the name is what is wanted next. */
function useAskedName(field: RefObject<HTMLInputElement | null>) {
  const store = useSamplesStore();
  const isAsked = useSamplesState((state) => state.asksName);
  useEffect(() => {
    if (!isAsked) return;
    field.current?.focus();
    field.current?.select();
    store.setState({ asksName: false });
  }, [isAsked, field, store]);
}
