import { cn } from "@/lib/cn";
import { MATERIALS } from "@/content/pages/materials";

import { ContentSection } from "./content-section";
import { InkOnStock } from "./ink-on-stock";
import { contentContainer, PageHeading, RelatedLinks } from "./page-frame";

import type { ReactNode } from "react";

/** The materials page: the same inks on the three grounds side by side, then the goods with the methods for each. */
export function MaterialsPage({ goods }: { goods: ReactNode }) {
  return (
    <>
      <PageHeading title={MATERIALS.title} summary={MATERIALS.summary} />
      <div className={cn(contentContainer, "pb-16")}>
        <ContentSection id={MATERIALS.inks.id} title={MATERIALS.inks.title} wide>
          <InkOnStock />
        </ContentSection>
        <ContentSection id={MATERIALS.goods.id} title={MATERIALS.goods.title}>
          {goods}
        </ContentSection>
      </div>
      <RelatedLinks links={MATERIALS.related} />
    </>
  );
}
