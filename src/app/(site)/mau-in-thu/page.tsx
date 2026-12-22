import { ReadingPage } from "@/components/storefront/content";
import { PRINT_SAMPLES } from "@/content/pages/print-samples";
import { pageMetadata } from "@/content/metadata";

export const metadata = pageMetadata("/mau-in-thu", PRINT_SAMPLES);

export default function PrintSamplesPage() {
  return (
    <ReadingPage
      content={PRINT_SAMPLES}
      picture={{
        src: "/landing/plates/p7-proof.webp",
        alt: "Tờ in thử trên bàn soi, cạnh kính soi và một chiếc ly",
        position: "75% 50%",
      }}
    />
  );
}
