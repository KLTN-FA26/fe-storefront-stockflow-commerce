import { cn } from "@/lib/cn";
import { DESIGN_GUIDE } from "@/content/pages/design-guide";

import { Opening, openingTitle } from "./opening";
import { contentContainer, ReadingStretch, UpdatedLine } from "./page-frame";
import { ReadingBody } from "./reading-page";
import { TemplateKey, TemplateParts, TemplateSheet } from "./template-figure";

/** The design guide: the cup's wall laid flat, as large as the window allows, with the lines a designer works to. */
export function DesignGuidePage() {
  const { title, summary, updated } = DESIGN_GUIDE;
  return (
    <div data-tone="slate" className="bg-bg-surface text-ink-primary">
      <Opening ground="bg-stock-clear text-stock-ink [--accent:var(--stock-ink)]">
        <TemplateSheet className="big:top-[47%] big:left-[14rem] big:w-[80rem] absolute top-1/2 left-[20rem] w-[65rem] -translate-y-1/2" />
        <TemplateKey className="absolute top-12" />
        <div className="absolute bottom-10 w-[23rem]">
          <h1 className={openingTitle}>{title}</h1>
          <div className="mt-4 space-y-3 text-lg leading-7">
            {summary.map((sentence) => (
              <p key={sentence} className="text-pretty">
                {sentence}
              </p>
            ))}
          </div>
        </div>
      </Opening>
      <ReadingStretch>
        <ReadingBody content={DESIGN_GUIDE} slots={{ template: () => <TemplateParts /> }} />
        <UpdatedLine date={updated} className={cn(contentContainer, "pb-10")} />
      </ReadingStretch>
    </div>
  );
}
