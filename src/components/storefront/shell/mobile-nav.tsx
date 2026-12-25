"use client";

import { Menu } from "lucide-react";
import dynamic from "next/dynamic";
import { useState } from "react";

/** Narrow windows only: the drawer and its library are fetched when it is asked for. */
const MobileSheet = dynamic(() => import("./mobile-sheet").then((part) => part.MobileSheet), {
  ssr: false,
});

export function MobileNav() {
  const [open, setOpen] = useState<boolean | null>(null);
  return (
    <>
      <button
        type="button"
        aria-label="Mở menu"
        aria-haspopup="dialog"
        aria-expanded={open === true}
        onClick={() => setOpen(true)}
        className="text-ink-primary -ml-2.5 inline-flex size-11 cursor-pointer items-center justify-center rounded-full lg:hidden"
      >
        <Menu aria-hidden="true" className="size-5" />
      </button>
      {open === null ? null : <MobileSheet open={open} onOpenChange={setOpen} />}
    </>
  );
}
