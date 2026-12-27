import { BACKOFFICE_ORIGINS } from "@/lib/config";

import { SamplePreview } from "@/features/product-design/components/sample-preview";

import { STUDIO_FONTS } from "../(studio)/design/fonts";

import type { Metadata } from "next";

/** Stands hidden in the back office's sample composer; nobody opens it by itself. */
export const metadata: Metadata = {
  title: "Xem thử mẫu",
  robots: { index: false, follow: false },
};

export default function SamplePreviewPage() {
  return <SamplePreview origins={BACKOFFICE_ORIGINS} fonts={STUDIO_FONTS} />;
}
