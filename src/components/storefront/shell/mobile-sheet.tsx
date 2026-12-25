"use client";

import { BRAND } from "@/constants";
import { cn } from "@/lib/cn";

import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

import { IntentLink } from "../intent-link";
import {
  companyLinks,
  guideMenu,
  mainLinks,
  type NavLink,
  policyMenu,
  publicLinks,
  publicTrailingLinks,
  supportLinks,
} from "./nav-config";

const groups: { title: string; links: readonly NavLink[] }[] = [
  { title: "Sản phẩm và công nghệ in", links: [...publicLinks, ...guideMenu.links] },
  { title: "Đặt in", links: mainLinks },
  { title: "Tài khoản", links: companyLinks },
  { title: "Hỗ trợ", links: [...supportLinks, ...publicTrailingLinks] },
  { title: policyMenu.label, links: policyMenu.links },
];

/** The whole menu of a narrow window, in a drawer. */
export function MobileSheet({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="left"
        className="border-border-default bg-bg-surface text-ink-primary overflow-y-auto"
      >
        <SheetHeader>
          <SheetTitle className="text-sub">
            {BRAND.wordmark.primary}
            {BRAND.wordmark.accent}
          </SheetTitle>
          <SheetDescription className="sr-only">
            Sản phẩm, thiết kế, tài khoản và hỗ trợ
          </SheetDescription>
        </SheetHeader>
        <nav aria-label="Menu di động" className="grid gap-5 px-4 pb-6">
          {groups.map((group) => (
            <div key={group.title} className="grid gap-1">
              <p className="text-ink-tertiary px-3 text-xs font-semibold">{group.title}</p>
              {group.links.map((link) => (
                <SheetClose asChild key={`${group.title}-${link.label}`}>
                  <IntentLink
                    href={link.href}
                    className={cn(
                      "hover:bg-bg-subtle flex min-h-11 items-center rounded-[var(--r-md)] px-3 text-sm",
                      link.highlight ? "text-accent font-semibold" : "text-ink-primary font-medium",
                    )}
                  >
                    {link.label}
                  </IntentLink>
                </SheetClose>
              ))}
            </div>
          ))}
        </nav>
      </SheetContent>
    </Sheet>
  );
}
