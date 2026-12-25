"use client";

import { Search, X } from "lucide-react";

/** Looks a conversation up by its goods, by the project it is called by or by its last words. */
export function ListSearch({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="relative mx-6">
      <Search
        aria-hidden="true"
        className="text-ink-secondary pointer-events-none absolute top-1/2 left-0 size-5 -translate-y-1/2"
      />
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-label="Tìm cuộc trò chuyện"
        placeholder="Tìm cuộc trò chuyện"
        className="border-border-strong text-support text-ink-primary placeholder:text-ink-secondary focus-visible:border-ink-primary h-12 w-full border-b bg-transparent pr-11 pl-8 outline-none focus-visible:border-b-2 [&::-webkit-search-cancel-button]:hidden"
      />
      {value ? (
        <button
          type="button"
          aria-label="Xóa từ khóa"
          onClick={() => onChange("")}
          className="text-ink-secondary hover:text-ink-primary absolute top-0 -right-2 flex size-12 items-center justify-center"
        >
          <X aria-hidden="true" className="size-5" />
        </button>
      ) : null}
    </div>
  );
}
