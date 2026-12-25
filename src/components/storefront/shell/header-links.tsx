import { headerEntry } from "./header-style";
import { NavLink } from "./nav-link";

import type { NavLink as NavLinkItem } from "./nav-config";

/** Entries of one row of the header. `siblings`: every address of the row, to mark only the closest one. */
export function HeaderLinks({
  links,
  siblings,
  place,
}: {
  links: readonly NavLinkItem[];
  siblings: readonly string[];
  place?: string | null | undefined;
}) {
  return links.map((link) => (
    <NavLink key={link.label} href={link.href} siblings={siblings} place={place} {...headerEntry}>
      {link.label}
    </NavLink>
  ));
}
