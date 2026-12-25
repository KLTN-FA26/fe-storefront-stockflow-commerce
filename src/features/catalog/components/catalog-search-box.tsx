"use client";

import { useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";

import { STORE_ROUTES } from "@/constants";
import { cn } from "@/lib/cn";
import { goodsPhoto } from "@/lib/catalog/goods-photo";
import { goodsTitle } from "@/lib/catalog/goods-words";
import { useSignedIn } from "@/lib/auth/use-signed-in";
import { GoodsPicture } from "@/components/storefront/desk/goods-picture";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { useCurrentSearch } from "../current-search-store";
import { CATALOG_QUERY_MAX } from "../schemas";
import { useCompletions } from "../use-completions";

import type { SearchSuggestion } from "../types";

/** A product the search found, told by its picture and its name; by its code too when that is what was typed. */
function Completion({ found, typed }: { found: SearchSuggestion; typed: string }) {
  const sku = found.sku ?? "";
  const byCode = sku.toLowerCase().includes(typed.trim().toLowerCase());
  return (
    <>
      <GoodsPicture
        said={[sku, found.title]}
        src={goodsPhoto(found.imageUrl)}
        sizes="3rem"
        className="size-12 shrink-0 rounded-[var(--r-sm)]"
      />
      <span className="min-w-0">
        <span className="text-ink-primary line-clamp-2 font-medium">
          {goodsTitle(found.title, sku)}
        </span>
        {byCode ? <span className="text-ink-secondary block break-all">{sku}</span> : null}
      </span>
    </>
  );
}

/**
 * The header search box with completions (the first variants GET /catalog/variants finds). Without a
 * session the box still searches (the search page asks to sign in), it just has no
 * completions: the BE answers them to signed-in callers only. Results open on /search?q=; without
 * JS it is a plain GET form to the same page. On /search it shows the text searched (the page
 * tells it, see current-search-store), and a new text keeps the chosen sort.
 */
export function CatalogSearchBox({ className }: { className?: string | undefined }) {
  const router = useRouter();
  const listId = useId();
  const field = useRef<HTMLInputElement>(null);
  const signedIn = useSignedIn();
  const current = useCurrentSearch();
  const seed = current?.q ?? "";
  const [value, setValue] = useState(seed);
  const [seededWith, setSeededWith] = useState(seed);
  if (seed !== seededWith) {
    // The page shows another search (a submit, a link, Back): show its text. Leaving /search or
    // clearing the text only empties the box if the customer had not typed something else.
    setSeededWith(seed);
    if (seed || value === seededWith) setValue(seed);
  }
  const [open, setOpen] = useState(false);
  const { suggestions, active, setActive } = useCompletions(value, signedIn === true && open);
  const expanded = open && suggestions.length > 0;

  const go = (href: string) => {
    setOpen(false);
    setActive(-1);
    router.push(href);
  };
  const search = () => {
    const q = [...value.trim()].slice(0, CATALOG_QUERY_MAX).join("");
    if (!q) return go(current ? STORE_ROUTES.catalog.search : STORE_ROUTES.catalog.list);
    const sort = current?.sort ? `&sort=${encodeURIComponent(current.sort)}` : "";
    go(`${STORE_ROUTES.catalog.search}?q=${encodeURIComponent(q)}${sort}`);
  };

  return (
    <form
      role="search"
      method="get"
      action={STORE_ROUTES.catalog.search}
      onSubmit={(event) => {
        event.preventDefault();
        // Only an option the customer can see: after Escape or a blur, Enter searches the text.
        const chosen = expanded ? suggestions[active] : undefined;
        if (chosen) go(STORE_ROUTES.catalog.detail(chosen.slug));
        else search();
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      className={cn(
        "group/search bg-bg-subtle ring-border-default focus-within:ring-accent relative flex h-11 w-full items-center rounded-[var(--r-md)] ring-1 ring-inset focus-within:ring-2",
        className,
      )}
    >
      <Input
        ref={field}
        type="search"
        name="q"
        role="combobox"
        aria-label="Tìm sản phẩm"
        aria-expanded={expanded}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={expanded && active >= 0 ? `${listId}-${active}` : undefined}
        autoComplete="off"
        maxLength={CATALOG_QUERY_MAX}
        placeholder="Tìm sản phẩm theo tên…"
        value={value}
        onChange={(event) => {
          setValue(event.target.value);
          setOpen(true);
          setActive(-1);
        }}
        // The text already searched needs no completions: they open once it is edited.
        onFocus={() => setOpen(value.trim() !== seed.trim())}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            // A search field clears itself on Escape: the first Escape only closes the list.
            if (expanded) event.preventDefault();
            setOpen(false);
            setActive(-1);
          } else if (event.key === "ArrowDown" && (!open || suggestions.length > 0)) {
            // A closed box opens first (e.g. the text shown on /search), then moves down the list.
            event.preventDefault();
            if (!open) setOpen(true);
            else setActive((i) => (i + 1) % suggestions.length);
          } else if (event.key === "ArrowUp" && expanded) {
            event.preventDefault();
            setActive((i) => (i <= 0 ? suggestions.length - 1 : i - 1));
          }
        }}
        className="text-ink-primary placeholder:text-ink-tertiary h-full flex-1 rounded-[var(--r-md)] border-0 bg-transparent pl-3 shadow-none focus-visible:ring-0 dark:bg-transparent [&::-webkit-search-cancel-button]:hidden"
      />
      {value ? (
        // In place of the browser's own cross, whose ink does not follow the ground of the header. The keyboard has Escape.
        <button
          type="button"
          tabIndex={-1}
          aria-label="Xóa chữ đang tìm"
          className="text-ink-secondary hover:text-ink-primary hidden size-9 shrink-0 cursor-pointer place-items-center group-focus-within/search:grid group-hover/search:grid"
          onClick={() => {
            setValue("");
            setOpen(false);
            field.current?.focus();
          }}
        >
          <X className="size-4.5" aria-hidden="true" />
        </button>
      ) : null}
      <Button
        type="submit"
        variant="ghost"
        aria-label="Tìm kiếm"
        className="text-ink-secondary hover:text-ink-primary focus-visible:ring-accent size-11 shrink-0 rounded-[var(--r-md)] focus-visible:ring-2"
      >
        <Search className="size-5" aria-hidden="true" />
      </Button>
      <ul
        id={listId}
        role="listbox"
        aria-label="Gợi ý sản phẩm"
        hidden={!expanded}
        className="bg-bg-surface border-border-default absolute top-full right-0 left-0 z-50 mt-1 overflow-hidden rounded-[var(--r-md)] border shadow-[var(--sh-md)]"
      >
        {suggestions.map((suggestion, index) => (
          <li
            key={`${suggestion.slug}-${suggestion.sku ?? ""}`}
            id={`${listId}-${index}`}
            role="option"
            aria-selected={index === active}
            className={cn(
              "text-note flex cursor-pointer items-center gap-3 p-2",
              index === active ? "bg-bg-muted" : "hover:bg-bg-subtle",
            )}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => go(STORE_ROUTES.catalog.detail(suggestion.slug))}
          >
            <Completion found={suggestion} typed={value} />
          </li>
        ))}
      </ul>
    </form>
  );
}
