import { STORE_ROUTES } from "@/constants/routes";
import { PRINT_SAMPLES } from "@/content/pages/print-samples";
import { cn } from "@/lib/cn";

import { PageInk } from "../home/page-ink";
import { CustomerOnly } from "../shell/session-view";
import { Opening, openingTitle } from "./opening";
import { PageEnding } from "./page-ending";
import { ContentLink } from "./rich-text";
import { Count } from "./samples/count";
import { ProofTrial } from "./samples/proof-trial";
import { Turns } from "./samples/turns";

/**
 * Approving a proof: the visitor answers one, as a customer does in every order; then whose turn it is, what counts as a
 * free proof, and what an approved one decides.
 */
export function PrintSamplesPage() {
  const { title, free, own } = PRINT_SAMPLES;
  return (
    <PageInk of="printSamples">
      <div data-ground="wine" className="bg-bg-surface text-ink-primary">
        <Opening tone="wine" className="grid">
          <div className="relative my-[clamp(calc(0.6*var(--u)),calc((100dvh-var(--header-h)-37*var(--u))/2),calc(1.9*var(--u)))] min-h-[calc(34*var(--u))]">
            <ProofTrial>
              <h1 className={cn(openingTitle, "max-w-[6em]")}>{title}</h1>
              <p className="heading-page text-print-pale text-section mt-[calc(1.2*var(--u))] text-balance">
                {free}
              </p>
              <CustomerOnly>
                <p className="text-read mt-[calc(1*var(--u))]">
                  <ContentLink href={STORE_ROUTES.printSamples.list} plain>
                    {own}
                  </ContentLink>
                </p>
              </CustomerOnly>
            </ProofTrial>
          </div>
        </Opening>
        <Turns />
        <Count />
        <PageEnding from="printSamples" />
      </div>
    </PageInk>
  );
}
