"use client";

import { FileDown } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";

import { downloadBlankTemplate } from "./blank-template";
import { useStudio } from "./studio-context";

const FAILED = "Chưa tạo được khuôn. Kiểm tra mạng rồi bấm lại.";

/** "Tải khuôn trống": the product's faces as empty pages of their true size, to draw on in another program. */
export function BlankTemplateButton({ className }: { className?: string }) {
  const services = useStudio();
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");
  const download = async () => {
    setState("busy");
    try {
      await downloadBlankTemplate(services);
      setState("idle");
      services.announce("Đã tải khuôn trống về máy.");
    } catch {
      setState("failed");
    }
  };
  return (
    <div className={className}>
      <Button
        type="button"
        variant="outline"
        className="min-h-11 rounded-[var(--r-md)] px-3"
        disabled={state === "busy"}
        onClick={() => void download()}
      >
        <FileDown aria-hidden className="mr-1.5 size-4" />
        {state === "busy" ? "Đang tạo khuôn…" : "Tải khuôn trống"}
      </Button>
      {state === "failed" ? (
        <p role="alert" className="text-danger mt-1 text-xs">
          {FAILED}
        </p>
      ) : null}
    </div>
  );
}
