import { DESIGN_GUIDE } from "@/content/pages/design-guide";
import { cn } from "@/lib/cn";

import { PageInk } from "../home/page-ink";
import { Checks } from "./design/checks";
import { Decisions } from "./design/decisions";
import { Files } from "./design/files";
import { Resolution } from "./design/resolution";
import { SheetLines, SheetPrint } from "./design/sheet";
import { StarTrial } from "./design/star-trial";
import { StartLink } from "./design/start-link";
import { Opening, openingTitle } from "./opening";
import { PageEnding } from "./page-ending";
import { Unbroken } from "./unbroken";

/**
 * The design guide: the template of a cup in the visitor's print, and a star of it to move over the lines a designer
 * works to; then what a picture's resolution does, which files are taken, what the check finds and who decides.
 */
export function DesignGuidePage() {
  const { title, summary, trial } = DESIGN_GUIDE;
  return (
    <PageInk of="designGuide">
      <div data-ground="slate" className="bg-bg-surface text-ink-primary">
        <Opening id={trial.id} tone="clear" className="grid">
          <div className="relative min-h-[calc(36*var(--u))]">
            <h1 className={cn(openingTitle, "absolute top-[calc(1.7*var(--u))] whitespace-nowrap")}>
              {title}
            </h1>
            <div className="absolute bottom-[calc(1.9*var(--u))] w-[calc(25*var(--u))]">
              <p className="text-lead mb-[calc(1.3*var(--u))] text-pretty">
                <Unbroken text={summary} />
              </p>
              <StartLink />
            </div>
            <StarTrial print={<SheetPrint />} lines={<SheetLines />} />
          </div>
        </Opening>
        <Resolution />
        <Files />
        <Checks />
        <Decisions />
        <PageEnding from="designGuide" />
      </div>
    </PageInk>
  );
}
