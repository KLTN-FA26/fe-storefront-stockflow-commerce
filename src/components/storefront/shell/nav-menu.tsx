"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown } from "lucide-react";

import { cn } from "@/lib/cn";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import type { NavLink } from "./nav-config";

/**
 * A header entry that opens a short list of pages ("Chính sách", "Hướng dẫn"). Radix gives the menu its keyboard and
 * screen-reader behaviour; each item is a real link. The trigger carries the current bar on any of its pages, and the
 * page itself is `aria-current` in the open list.
 */
export function NavMenu({
  label,
  links,
  className,
  currentClassName,
  idleClassName,
}: {
  label: string;
  links: readonly NavLink[];
  className: string;
  currentClassName: string;
  idleClassName: string;
}) {
  const pathname = usePathname();
  const current = links.some((link) => link.href === pathname);
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        data-current={current || undefined}
        className={cn(
          className,
          "data-[state=open]:text-ink-primary gap-1 [&>svg]:transition-transform data-[state=open]:[&>svg]:rotate-180",
          current ? currentClassName : idleClassName,
        )}
      >
        {label}
        <ChevronDown aria-hidden="true" className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-56 p-1.5">
        {links.map((link) => (
          <DropdownMenuItem
            key={link.href}
            asChild
            className="focus:bg-bg-muted focus:text-ink-primary min-h-10 cursor-pointer px-3 text-sm aria-[current=page]:font-semibold"
          >
            <Link href={link.href} aria-current={link.href === pathname ? "page" : undefined}>
              {link.label}
            </Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
