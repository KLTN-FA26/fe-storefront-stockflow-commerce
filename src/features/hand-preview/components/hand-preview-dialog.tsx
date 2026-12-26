"use client";

import { X } from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogPortal, DialogTitle } from "@/components/ui/dialog";

import type { HandPreviewView } from "./hand-preview-view";
import type { Product } from "../engine/things";

type View = typeof HandPreviewView;
type Holding = {
  product: Product;
  /** Where the tracker's files are served. */
  folder: string;
};

/** The part that draws and looks for hands comes only once somebody wants it. */
function useView() {
  const [view, setView] = useState<{ is: View | "loading" | "failed" }>({ is: "loading" });
  useEffect(() => {
    let gone = false;
    const show = (is: View | "failed") => (gone ? undefined : setView({ is }));
    import("./hand-preview-view").then(
      (mod) => show(mod.HandPreviewView),
      () => show("failed"),
    );
    return () => {
      gone = true;
    };
  }, []);
  return view.is;
}

const Shown = ({ View, ...holding }: Holding & { View: View }) => <View {...holding} />;

/**
 * The hand preview over the whole page, for as long as it is mounted: closing it turns the camera off. It covers everything,
 * so nothing is dimmed or blurred behind it, which would cost every picture its time.
 */
export function HandPreviewDialog({ product, folder, onClose }: Holding & { onClose: () => void }) {
  const view = useView();
  // the focus goes back to what opened it: the dialog only knows of a trigger of its own
  const [opener] = useState(() => document.activeElement);
  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogPortal>
        <DialogPrimitive.Content
          aria-describedby={undefined}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (opener instanceof HTMLElement) opener.focus({ preventScroll: true });
          }}
          className="bg-bg-base text-ink-primary fixed inset-0 z-50 outline-none"
        >
          <DialogTitle className="sr-only">Cầm thử {product.name} trên tay</DialogTitle>
          {typeof view === "string" ? (
            <p role="status" className="grid size-full place-items-center p-4 text-center">
              {view === "loading"
                ? "Đang mở…"
                : "Phần cầm thử chưa mở được. Bạn đóng lại rồi thử lần nữa giúp mình."}
            </p>
          ) : (
            <Shown View={view} product={product} folder={folder} />
          )}
          <DialogClose asChild>
            <Button
              variant="secondary"
              className="absolute top-4 right-4 h-11 px-4 shadow-[var(--sh-md)]"
            >
              <X aria-hidden /> Đóng
            </Button>
          </DialogClose>
        </DialogPrimitive.Content>
      </DialogPortal>
    </Dialog>
  );
}
