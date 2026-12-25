"use client";

import { Plus } from "lucide-react";
import { useQueryStates } from "nuqs";
import { useEffect, useState } from "react";

import { STORE_ROUTES } from "@/constants";
import { deskColumn, deskTab } from "@/components/storefront/desk/desk-page";
import { ListPagination } from "@/components/storefront/list-pagination";
import { cta } from "@/components/storefront/cta";
import { useSignedIn } from "@/lib/auth/use-signed-in";
import { cn } from "@/lib/cn";

import { useProjects } from "../queries";
import { CreateProjectDialog } from "./create-project-dialog";
import { DesignWaitingNotice } from "./design-list-states";
import {
  NoClosedProjects,
  NoProjectsYet,
  ProjectListLoading,
  ProjectLoadError,
  ProjectsSignIn,
} from "./project-list-states";
import { PROJECT_TAB_IDS, PROJECT_TABS, projectListUrlState } from "./project-list-tabs";
import { ProjectShelf, ProjectShelvesSkeleton, shelfGrid } from "./project-shelf";
import { ProjectsCover } from "./projects-cover";

/** Six rows of two. */
const PROJECT_PAGE_SIZE = 12;

/** `/design/projects`: signed-in customers only (ruling R18). */
export function ProjectListScreen() {
  const signedIn = useSignedIn();
  if (signedIn) return <SignedInProjectList />;
  if (signedIn === undefined) return <ProjectListLoading />;
  return <ProjectsSignIn from={STORE_ROUTES.design.projects} />;
}

function SignedInProjectList() {
  const [url, setUrl] = useQueryStates(projectListUrlState, { history: "push" });
  const [creating, setCreating] = useState(false);
  const tab = url.tab;
  // Never send page < 1 to the BE, whatever the URL says.
  const page = url.page >= 1 ? url.page : 1;
  const list = useProjects({ page, size: PROJECT_PAGE_SIZE, status: PROJECT_TABS[tab].status });
  const { data, isPending, isPaused, isFetching, isPlaceholderData, error, refetch } = list;

  // Bring an out-of-range URL page back to a real one (replace, so Back skips the bad URL).
  useEffect(() => {
    if (url.page !== page) void setUrl({ page }, { history: "replace" });
    else if (data && !isPlaceholderData && page > Math.max(data.totalPages, 1)) {
      void setUrl({ page: Math.max(data.totalPages, 1) }, { history: "replace" });
    }
  }, [url.page, page, data, isPlaceholderData, setUrl]);

  let body;
  // A kept-previous page with nothing in it is the other tab's answer: do not show it as this tab's.
  // Another tab's shelves (kept as placeholder while this tab loads) must not stand in for its own.
  const otherTabShown =
    isPlaceholderData && data?.items.some((p) => p.status !== PROJECT_TABS[tab].status) === true;
  if (isPending || (isPlaceholderData && data?.totalElements === 0) || otherTabShown) {
    body = (
      <div className="space-y-4">
        {isPaused && <DesignWaitingNotice />}
        <ProjectShelvesSkeleton />
      </div>
    );
  } else if (error && !data) {
    body = <ProjectLoadError error={error} onRetry={() => void refetch()} retrying={isFetching} />;
  } else if (!data || data.totalElements === 0) {
    body =
      tab === "active" ? (
        <NoProjectsYet onCreate={() => setCreating(true)} />
      ) : (
        <NoClosedProjects onShowActive={() => void setUrl({ tab: null, page: null })} />
      );
  } else {
    // The project touched last leads when they do not make even rows, so no row ends in a hole.
    const leads = data.items.length % 2 === 1;
    body = (
      <>
        <ul
          aria-label="Danh sách dự án"
          aria-busy={isPlaceholderData}
          className={cn(shelfGrid, isPlaceholderData && "opacity-60")}
        >
          {data.items.map((project, index) => (
            <li key={project.id} className={cn(leads && index === 0 && "lg:col-span-2")}>
              <ProjectShelf project={project} wide={leads && index === 0} />
            </li>
          ))}
        </ul>
        <ListPagination
          label="Phân trang dự án"
          page={data.page}
          totalPages={data.totalPages}
          hasPrevious={data.hasPrevious}
          hasNext={data.hasNext}
          busy={isPlaceholderData}
          onPageChange={(next) => void setUrl({ page: next }, { scroll: true })}
        />
      </>
    );
  }

  return (
    <div data-full="">
      <ProjectsCover
        action={
          <button
            type="button"
            className={cn(cta({ size: "screen" }), "cursor-pointer")}
            onClick={() => setCreating(true)}
          >
            <Plus aria-hidden className="size-5" />
            Tạo dự án
          </button>
        }
        foot={
          <div role="group" aria-label="Lọc dự án theo trạng thái" className="flex gap-7">
            {PROJECT_TAB_IDS.map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={tab === id}
                className={deskTab}
                onClick={() => void setUrl({ tab: id, page: null })}
              >
                {PROJECT_TABS[id].label}
              </button>
            ))}
          </div>
        }
      />
      <div className={cn(deskColumn, "pt-10 pb-20")}>{body}</div>
      <CreateProjectDialog open={creating} onOpenChange={setCreating} />
    </div>
  );
}
