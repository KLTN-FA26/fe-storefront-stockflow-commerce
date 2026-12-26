import { STORE_ROUTES } from "@/constants";
import { usePagePath } from "@/hooks/use-page-path";

import { ListPagination } from "@/components/storefront/list-pagination";

import { ListFold } from "./list-fold";
import { ProjectEntryRow } from "./project-entry-row";
import { TalkRow } from "./talk-row";

import type { ChatConversation } from "../types";
import type { TalkList } from "./use-talk-list";

/** The rows of the list: what is being talked about, then, folded, projects without a word yet and ended talks. */
export function TalkRows({
  talks,
  projectOnScreen,
}: {
  talks: TalkList;
  projectOnScreen: string | null;
}) {
  const pathname = usePagePath();
  const { open, ended, starts, searching, retryProjects } = talks;
  const page = talks.list.data;
  // `/chat?projectId=` shows the project's current conversation without naming it.
  const current =
    projectOnScreen && pathname === STORE_ROUTES.chat.list
      ? [...open, ...ended].find((row) => row.project?.id === projectOnScreen)
      : undefined;
  const isOpen = (row: ChatConversation) =>
    row === current || pathname === STORE_ROUTES.chat.detail(row.id);
  const rows = (of: readonly ChatConversation[]) =>
    of.map((row) => (
      <li key={row.id}>
        <TalkRow conversation={row} open={isOpen(row)} />
      </li>
    ));

  return (
    <>
      {open.length > 0 ? <ul aria-label="Đang trao đổi">{rows(open)}</ul> : null}
      {searching && open.length + ended.length === 0 ? (
        <p className="text-support text-ink-secondary px-6 py-4">
          Không có cuộc trò chuyện nào khớp.
        </p>
      ) : null}
      {starts.length > 0 ? (
        <ListFold
          title={`Dự án chưa trao đổi (${starts.length})`}
          shown={open.length === 0 || starts.some(({ id }) => id === projectOnScreen)}
        >
          <ul>
            {starts.map((project) => (
              <li key={project.id}>
                <ProjectEntryRow project={project} current={project.id === projectOnScreen} />
              </li>
            ))}
          </ul>
        </ListFold>
      ) : null}
      {ended.length > 0 ? (
        <ListFold
          key={searching ? "found" : "all"}
          title={`Đã kết thúc (${ended.length})`}
          unread={ended.reduce((sum, row) => sum + (row.unread ?? 0), 0)}
          shown={searching || open.length === 0 || ended.some(isOpen)}
        >
          <ul>{rows(ended)}</ul>
        </ListFold>
      ) : null}
      {retryProjects ? (
        <p className="text-note text-ink-secondary flex flex-wrap items-center gap-x-3 px-6 py-2">
          Chưa tải được danh sách dự án.
          <button
            type="button"
            onClick={retryProjects}
            className="text-ink-primary min-h-11 font-semibold underline underline-offset-4"
          >
            Thử lại
          </button>
        </p>
      ) : null}
      {page && !searching ? (
        <div className="px-6 pb-6">
          <ListPagination
            label="Phân trang cuộc trò chuyện"
            page={page.page}
            totalPages={page.totalPages}
            hasPrevious={page.hasPrevious}
            hasNext={page.hasNext}
            busy={talks.list.isPlaceholderData}
            onPageChange={talks.setPage}
          />
        </div>
      ) : null}
    </>
  );
}
