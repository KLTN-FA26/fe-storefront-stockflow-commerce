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

const VIEWS: readonly { status: QuoteStatusFilter | null; label: string }[] = [
  { status: null, label: "Tất cả" },
  { status: "SENT", label: "Chờ Quý khách" },
];

/** Every quote or those that wait for an answer, as in the orders; and one project's, where quotes were asked by project. */
export function QuotesFilters({ state }: { state: ReturnType<typeof useQuotesScreenState> }) {
  const { status, projectId, projects, setUrl, filter, error } = state;
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
      <div role="group" aria-label="Lọc báo giá" className="flex flex-wrap gap-2">
        {VIEWS.map((view) => (
          <FilterPill
            key={view.label}
            active={status === view.status}
            aria-pressed={status === view.status}
            onClick={() => filter(view.status)}
          >
            {view.label}
          </FilterPill>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Label htmlFor="quote-project-filter">{L.project}</Label>
        <Select
          value={projectId ?? "all"}
          onValueChange={(value) =>
            void setUrl({ projectId: value === "all" ? null : value, page: 1 })
          }
        >
          <SelectTrigger id="quote-project-filter" className="min-h-11 w-64">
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
          <Button type="button" variant="ghost" onClick={() => void projects.refetch()}>
            {L.retry}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
