"use client";

import { Moon, Sun } from "lucide-react";

import { useTheme } from "@/components/theme-provider";

export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";
  const Icon = isDark ? Sun : Moon;

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? "Chuyển sang sáng" : "Chuyển sang tối"}
      className="text-ink-secondary hover:text-ink-primary inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors"
    >
      <Icon aria-hidden="true" className="size-4" />
    </button>
  );
}
