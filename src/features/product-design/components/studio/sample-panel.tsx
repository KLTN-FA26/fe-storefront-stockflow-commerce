"use client";

import { useEffect } from "react";

import { Alert, ConfirmDialog, Skeleton } from "@/components/shared";

import { TOO_MANY_DRAWINGS } from "./add-drawing";
import { SampleFields } from "./sample-fields";
import { SampleGallery } from "./sample-gallery";
import { SamplePalettes } from "./sample-palettes";
import { UnreadSamples } from "./unread-samples";
import {
  useOfferedSamples,
  useSampleActions,
  useSamplesState,
  useSamplesStore,
} from "./samples-context";
import type { SampleProblem } from "./samples-store";

const PROBLEMS: Record<SampleProblem, string> = {
  unread: "Chưa tải được mẫu này. Hãy kiểm tra mạng rồi bấm lại.",
  "too-large": TOO_MANY_DRAWINGS,
};

/** Shown while the samples are on their way. */
const PLACES = 6;

/**
 * "Mẫu": finished designs on the customer's own product. They type the name of the shop, add their logo, and every
 * sample shows both; a press turns the design into that sample. What the customer has drawn themselves is only
 * given up on a yes.
 */
export function SamplePanel() {
  const store = useSamplesStore();
  const { lay } = useSampleActions();
  const { samples, status, retry, retrying } = useOfferedSamples();
  const asks = useSamplesState((state) => state.asks);
  const problem = useSamplesState((state) => state.problem);
  // Asked while the panel was closed, nobody saw the question: the design stays as it is.
  useEffect(() => {
    store.setState({ asks: null });
  }, [store]);

  if (status === "error") return <UnreadSamples {...{ retry, retrying }} />;
  if (status === "pending")
    return (
      <div role="status" aria-label="Đang tải mẫu" className="grid grid-cols-2 gap-2">
        {Array.from({ length: PLACES }, (_, i) => (
          <Skeleton key={i} className="aspect-square rounded-[var(--r-md)]" />
        ))}
      </div>
    );
  const [first] = samples;
  if (!first) return <p className="text-ink-secondary text-sm">Sản phẩm này chưa có mẫu.</p>;
  return (
    <div className="flex flex-col gap-4">
      <SampleFields />
      <SamplePalettes first={first} />
      {problem ? (
        <div role="alert">
          <Alert tone="danger">{PROBLEMS[problem]}</Alert>
        </div>
      ) : null}
      <SampleGallery samples={samples} onPick={(sample) => void lay(sample)} />
      <ConfirmDialog
        open={asks !== null}
        onOpenChange={(isOpen) => (isOpen ? undefined : store.setState({ asks: null }))}
        title="Thay bản vẽ bằng mẫu này?"
        description="Mọi thứ đang có trên các mặt sẽ được thay bằng mẫu. Bạn vẫn hoàn tác được."
        confirmLabel="Thay bằng mẫu"
        cancelLabel="Giữ bản vẽ"
        variant="default"
        onConfirm={() => {
          if (asks) void lay(asks, { mayReplace: true });
        }}
      />
    </div>
  );
}
