import { FLOW_TEXT } from "@/constants/quote-quotes-filters-text";
import { QUOTE_REQUEST_LABELS as L } from "@/constants/quote-request";

import { FilterPill } from "@/components/storefront/filter-pill";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import type { QuoteStatusFilter } from "../types";
import type { useQuotesScreenState } from "./use-quotes-screen-state";

const NEEDS_REPLY: QuoteStatusFilter = "SENT";
export function QuotesFilters({ state }: { state: ReturnType<typeof useQuotesScreenState> }) {
  const { status, projectId, projects, setUrl, filter, error } = state;
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div role="group" aria-label={FLOW_TEXT.quotesFiltersText1} className="flex flex-wrap gap-2">
        <FilterPill
          active={status === null}
          aria-pressed={status === null}
          onClick={() => filter(null)}
        >
          {FLOW_TEXT.quotesFiltersText2}
        </FilterPill>
        <FilterPill
          active={status === NEEDS_REPLY}
          aria-pressed={status === NEEDS_REPLY}
          onClick={() => filter(NEEDS_REPLY)}
        >
          {FLOW_TEXT.quotesFiltersText3}
        </FilterPill>
      </div>
      <div className="grid w-full gap-2 sm:w-64">
        <Label htmlFor="quote-project-filter">{L.project}</Label>
        <Select
          value={projectId ?? "all"}
          onValueChange={(value) =>
            void setUrl({ projectId: value === "all" ? null : value, page: 1 })
          }
        >
          <SelectTrigger id="quote-project-filter" className="min-h-11 w-full">
            <SelectValue placeholder={L.allProjects} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{L.allProjects}</SelectItem>
            {projects.data?.map((project) => (
              <SelectItem key={project.id} value={project.id}>
                {project.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {projects.error && !error ? (
          <Button
            type="button"
            variant="ghost"
            className="min-h-11"
            onClick={() => void projects.refetch()}
          >
            {L.retry}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
