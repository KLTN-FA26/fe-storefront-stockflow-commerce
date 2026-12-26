"use client";

import { useQueryState } from "nuqs";
import { useEffect } from "react";

import { STORE_ROUTES } from "@/constants";
import { onTone } from "@/constants/tones";
import { usePagePath } from "@/hooks/use-page-path";
import { cn } from "@/lib/cn";

import "@/components/storefront/desk/desk.css";
import css from "./chat-table.module.css";

import type { ReactNode } from "react";

/** The chat belongs to the orders and lies on their green (constants/desk-pages.ts). */
const GROUND = "moss";

/** Dialogs and menus open outside the page, on `body`: they get its paper and its inks from there (as in DeskFrame). */
function useGroundOnBody() {
  useEffect(() => {
    const { dataset } = document.body;
    dataset.desk = "";
    dataset.ground = GROUND;
    return () => {
      delete dataset.desk;
      delete dataset.ground;
    };
  }, []);
}

/**
 * The whole window under the header as one table: the conversations on the green at the left, the open one beside them.
 * Only what lies on the table scrolls. On a phone one shows at a time: the list on `/chat`, the conversation (or a new
 * one) everywhere else.
 */
export function ChatShell({ inbox, children }: { inbox: ReactNode; children: ReactNode }) {
  const [projectId] = useQueryState("projectId");
  const onList = usePagePath() === STORE_ROUTES.chat.list && !projectId;
  useGroundOnBody();
  return (
    <div
      data-fluid=""
      data-desk=""
      data-ground={GROUND}
      className={cn(css.table, "text-ink-primary")}
    >
      <aside
        {...onTone(GROUND)}
        aria-label="Danh sách cuộc trò chuyện"
        className={cn(
          "bg-bg-surface text-ink-primary min-h-0 min-w-0 flex-col lg:flex",
          onList ? "flex" : "hidden",
        )}
      >
        {inbox}
      </aside>
      <div className={cn("min-h-0 min-w-0 flex-col lg:flex lg:pt-3", onList ? "hidden" : "flex")}>
        {children}
      </div>
    </div>
  );
}
