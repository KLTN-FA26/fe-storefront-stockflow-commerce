"use client";

import { Info } from "lucide-react";
import { useState } from "react";

import type { DesignDocumentRecord } from "../../types";
import { faceName } from "./face-name";
import { useEditorState, useStudio } from "./studio-context";

const FILES_KEPT = {
  waiting: "Bộ file đã gửi duyệt vẫn giữ nguyên.",
  approved: "Bộ file đã duyệt vẫn giữ nguyên.",
} as const;

/**
 * Says that the design was stored with one of the removed patterns (`droppedPatterns`), so those faces open with no
 * background, for as long as one of them has none. What the record said when the studio opened is kept: autosave
 * stores the design without the pattern at once, and the next visit has nothing to say.
 */
export function LegacyPatternNotice({ record }: { record: DesignDocumentRecord }) {
  const { template, surfaces, status, readOnly } = useStudio();
  const [dropped] = useState(record.droppedPatterns);
  const content = useEditorState((s) => s.document.surfaces);
  const bare = dropped.filter((code) => (content[code]?.background.kind ?? "none") === "none");
  if (bare.length === 0) return null;

  const names = bare.map((code) => faceName(template.printAreas, surfaces.order, code)).join(", ");
  const kept = status === "APPROVED" ? FILES_KEPT.approved : FILES_KEPT.waiting;
  return (
    <p
      role="status"
      aria-label="Họa tiết đã ngừng"
      className="bg-warning/10 border-border-default text-ink-primary flex items-start gap-2 border-b px-[var(--card-pad)] py-2 text-sm"
    >
      <Info aria-hidden className="text-warning mt-0.5 size-4 shrink-0" />
      <span>
        {`Họa tiết nền cũ đã ngừng dùng. ${names} đang để không nền`}
        {readOnly ? `. ${kept}` : ", bạn chọn họa tiết mới nhé."}
      </span>
    </p>
  );
}
