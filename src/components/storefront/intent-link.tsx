"use client";

import Link from "next/link";
import { type ComponentProps, useState } from "react";

/**
 * The link of the public site. Next's own fetches the code and the styles of every page a link in sight leads to: a
 * header's worth of pages behind each page, for a visitor who goes on to one of them. This one waits for the pointer or
 * the focus to come to it, which is early enough: the page is there before it is pressed.
 */
export function IntentLink({
  onPointerEnter,
  onFocus,
  ...props
}: Omit<ComponentProps<typeof Link>, "prefetch">) {
  const [wanted, setWanted] = useState(false);
  return (
    <Link
      {...props}
      prefetch={wanted ? null : false}
      onPointerEnter={(event) => {
        setWanted(true);
        onPointerEnter?.(event);
      }}
      onFocus={(event) => {
        setWanted(true);
        onFocus?.(event);
      }}
    />
  );
}
