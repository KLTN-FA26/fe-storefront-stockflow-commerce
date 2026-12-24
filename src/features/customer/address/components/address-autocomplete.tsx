"use client";

import { useState, type KeyboardEvent } from "react";
import type { UseFormRegisterReturn } from "react-hook-form";
import { MapPin } from "lucide-react";

import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { ADDRESS_GEO_LABELS } from "../labels";
import { useAddressSuggestions } from "../queries";
import { ADDRESS_SUGGESTION_RULES } from "../schemas";
import type { AddressSuggestion } from "../types";
import { AddressGeoStatus } from "./address-geo-status";

const NO_SUGGESTIONS: AddressSuggestion[] = [];

interface AddressAutocompleteProps {
  id: string;
  label: string;
  placeholder: string;
  /** The text in the field (watched form value). */
  value: string;
  /** The field's react-hook-form registration (name, onChange, onBlur, ref). */
  registration: UseFormRegisterReturn;
  /** Whether the address has a point on the map (BR-13 status line). */
  located: boolean;
  error?: string | undefined;
  onPick: (suggestion: AddressSuggestion) => void;
}

/**
 * A text field that offers Goong address suggestions as the customer types (kltn-docs 18 BR-13): from 3
 * characters, 300 ms after typing pauses, at most 5, picked with the mouse or ↑/↓ + Enter, closed with Esc.
 * No suggestions (feature off, Goong down, nothing found, request refused) → it is a plain text input: no
 * error, only the neutral status line under it.
 */
export function AddressAutocomplete({
  id,
  label,
  placeholder,
  value,
  registration,
  located,
  error,
  onPick,
}: AddressAutocompleteProps) {
  const listId = `${id}-suggestions`;
  const errorId = `${id}-error`;
  const statusId = `${id}-geo-status`;
  const [open, setOpen] = useState(false);
  const text = useDebouncedValue(value, ADDRESS_SUGGESTION_RULES.debounceMs).trim();
  const { data } = useAddressSuggestions(text, open);
  // Only the answer for the text on screen: nothing while the typed text is still settling.
  const suggestions = open && data && text === value.trim() ? data : NO_SUGGESTIONS;
  const expanded = suggestions.length > 0;

  const [active, setActive] = useState(-1);
  const [highlightedIn, setHighlightedIn] = useState(suggestions);
  if (suggestions !== highlightedIn) {
    // A new list drops the highlight, so Enter never picks an option the customer did not see.
    setHighlightedIn(suggestions);
    setActive(-1);
  }

  const pick = (suggestion: AddressSuggestion) => {
    setOpen(false);
    setActive(-1);
    onPick(suggestion);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!expanded) return;
    const count = suggestions.length;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((i) => (i + 1) % count);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((i) => (i <= 0 ? count - 1 : i - 1));
    } else if (event.key === "Enter" && suggestions[active]) {
      event.preventDefault(); // pick, do not submit the form
      pick(suggestions[active]);
    } else if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
      setActive(-1);
    }
  };

  return (
    <div
      className="relative space-y-2"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <Label htmlFor={id} className={cn(error && "text-danger-ink")}>
        {label}
      </Label>
      <Input
        id={id}
        role="combobox"
        aria-expanded={expanded}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={expanded && active >= 0 ? `${listId}-${active}` : undefined}
        aria-invalid={!!error}
        aria-describedby={error ? `${errorId} ${statusId}` : statusId}
        autoComplete="off"
        className="h-11"
        placeholder={placeholder}
        {...registration}
        onChange={(event) => {
          setOpen(true);
          setActive(-1);
          return registration.onChange(event);
        }}
        onKeyDown={onKeyDown}
      />
      <ul
        id={listId}
        role="listbox"
        aria-label={ADDRESS_GEO_LABELS.suggestions}
        hidden={!expanded}
        className="bg-bg-surface border-border-default absolute right-0 left-0 z-50 overflow-hidden rounded-[var(--r-md)] border shadow-[var(--sh-md)]"
      >
        {suggestions.map((suggestion, index) => (
          <li
            key={suggestion.placeId}
            id={`${listId}-${index}`}
            role="option"
            aria-selected={index === active}
            className={cn(
              "text-ink-primary flex min-h-11 cursor-pointer items-center gap-2 px-3 py-2 text-sm",
              index === active ? "bg-bg-muted" : "hover:bg-bg-subtle",
            )}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => pick(suggestion)}
          >
            <MapPin aria-hidden className="text-ink-tertiary size-4 shrink-0" />
            <span>{suggestion.description}</span>
          </li>
        ))}
      </ul>
      {error && (
        <p id={errorId} className="text-danger-ink text-xs">
          {error}
        </p>
      )}
      <AddressGeoStatus id={statusId} located={located} />
    </div>
  );
}
