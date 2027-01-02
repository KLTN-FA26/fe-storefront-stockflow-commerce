"use client";

import { useEffect } from "react";

import { deskToneAt } from "@/constants/desk-pages";
import { usePagePath } from "@/hooks/use-page-path";
import { cn } from "@/lib/cn";

import "./desk.css";
import css from "./desk.module.css";

import type { ReactNode } from "react";

/**
 * The ground of every page of the signed-in customer, in the colour of the place it belongs to: the type, the column and
 * the paper of the public pages, so signing in changes what one sees and not where one is. The window scrolls, as
 * everywhere on the site. Cards here have no shade: what stands in a section needs no box around it.
 */
export function DeskFrame({ children }: { children: ReactNode }) {
  const place = deskToneAt(usePagePath());
  // White paper lies as a sheet on the frame, which is no ground of its own.
  const tone = place === null || place === "white" ? "moss" : place;
  // Dialogs and lists open outside the page, on `body`: they get its paper and its inks from there.
  useEffect(() => {
    const { dataset } = document.body;
    dataset.desk = "";
    dataset.ground = tone;
    return () => {
      delete dataset.desk;
      delete dataset.ground;
    };
  }, [tone]);
  return (
    <div
      data-fluid=""
      data-desk=""
      data-ground={tone}
      className={cn(css.desk, "bg-bg-surface text-ink-primary [--card-shadow:none]")}
    >
      {children}
    </div>
  );
}
