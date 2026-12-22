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
 * screen-reader behaviour; each item is a real link. The trigger reads current on any of its pages.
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
        className={cn(className, "gap-1", current ? currentClassName : idleClassName)}
      >
        {label}
        <ChevronDown aria-hidden="true" className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-56 p-1.5">
        {links.map((link) => (
          <DropdownMenuItem
            key={link.href}
            asChild
            className="focus:bg-bg-subtle focus:text-ink-primary min-h-10 px-3 text-sm"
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
