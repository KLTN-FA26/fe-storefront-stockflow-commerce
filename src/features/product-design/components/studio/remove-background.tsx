"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

import { originalAssetId, takesPng, type ImageElement, type PrintAreaCode } from "../../engine";
import { RemoveBackgroundDialog } from "./remove-background-dialog";
import { useEditorState, useStudio } from "./studio-context";

type RemoveBackground = {
  /** The design can be changed and its template takes the PNG a cut image is stored as. */
  available: boolean;
  /** Opens the dialog on `element`, an image of the surface `code`. */
  open(code: PrintAreaCode, element: ImageElement): void;
};

const RemoveBackgroundContext = createContext<RemoveBackground | null>(null);

/**
 * The studio's one "Xóa nền ảnh" dialog, which the context bar and the check panel open. It sits above both: the bar
 * goes with the selection and moves its groups about, and an upload under way must not go with it. It closes by itself
 * when its image is gone, locked or replaced, or the design turns read-only.
 */
export function RemoveBackgroundProvider({ children }: { children: ReactNode }) {
  const { template } = useStudio();
  const [target, setTarget] = useState<{
    code: PrintAreaCode;
    id: string;
    assetId: string;
  } | null>(null);
  const readOnly = useEditorState((state) => state.readOnly);
  const element = useEditorState((state) =>
    target
      ? state.document.surfaces[target.code]?.elements.find((el) => el.id === target.id)
      : undefined,
  );
  const open = useCallback<RemoveBackground["open"]>(
    (code, element) => setTarget({ code, id: element.id, assetId: originalAssetId(element) }),
    [],
  );
  const available = !readOnly && takesPng(template);
  const value = useMemo(() => ({ available, open }), [available, open]);
  const shown =
    available &&
    target &&
    element?.type === "image" &&
    !element.locked &&
    originalAssetId(element) === target.assetId;

  return (
    <RemoveBackgroundContext.Provider value={value}>
      {children}
      {shown ? (
        <RemoveBackgroundDialog
          key={target.id}
          code={target.code}
          element={element}
          onClose={() => setTarget(null)}
        />
      ) : null}
    </RemoveBackgroundContext.Provider>
  );
}

/** The studio's "Xóa nền ảnh" (`RemoveBackgroundProvider`). */
export function useRemoveBackground(): RemoveBackground {
  const removal = useContext(RemoveBackgroundContext);
  if (!removal)
    throw new Error("useRemoveBackground must be used inside <RemoveBackgroundProvider>");
  return removal;
}
