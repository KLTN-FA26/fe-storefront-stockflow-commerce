"use client";

import { AlertTriangle, CheckCircle, Info, XCircle } from "lucide-react";
import { Toaster as SonnerToaster, toast as sonnerToast } from "sonner";

import { cn } from "@/lib/cn";

const TONES = {
  success: { icon: CheckCircle, ink: "text-positive-ink" },
  error: { icon: XCircle, ink: "text-danger-ink" },
  warning: { icon: AlertTriangle, ink: "text-warning-ink" },
  info: { icon: Info, ink: "text-info-ink" },
} as const;

type ToastTone = keyof typeof TONES;

function ToastContent({
  tone,
  title,
  description,
}: {
  tone: ToastTone;
  title: string;
  description?: string | undefined;
}) {
  const { icon: Icon, ink } = TONES[tone];
  return (
    <div className="border-border-default bg-bg-surface text-ink-primary text-note flex items-start gap-3 rounded-[var(--r-sm)] border px-4 py-3.5 font-sans shadow-[var(--sh-leaf)]">
      <Icon aria-hidden className={cn("mt-px size-5 shrink-0", ink)} />
      <div className="min-w-0">
        <p className="font-semibold">{title}</p>
        {description ? <p className="text-ink-secondary mt-0.5">{description}</p> : null}
      </div>
    </div>
  );
}

/** What was just done, or why it was not: one sheet under the header, at the edge of the window. Once, in the layout. */
export function ToastProvider() {
  return (
    <SonnerToaster
      position="top-right"
      offset={{ top: "calc(var(--header-h) + 1rem)", right: "1.5rem" }}
      toastOptions={{
        unstyled: true,
        className: "w-full",
        duration: 4000,
      }}
    />
  );
}

function fireToast(tone: ToastTone, title: string, description?: string) {
  sonnerToast.custom(() => <ToastContent tone={tone} title={title} description={description} />);
}

export const toast = {
  success: (title: string, description?: string) => fireToast("success", title, description),
  error: (title: string, description?: string) => fireToast("error", title, description),
  warning: (title: string, description?: string) => fireToast("warning", title, description),
  info: (title: string, description?: string) => fireToast("info", title, description),
};
