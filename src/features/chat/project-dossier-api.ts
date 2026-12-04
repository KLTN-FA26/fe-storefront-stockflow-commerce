import { useQuery } from "@tanstack/react-query";

import { CHAT_PROJECT_API } from "@/constants/chat-project";

import { api } from "@/lib/api/client";
import { QUERY_TIMES } from "@/lib/api/query-client";

import { projectDossierSchema } from "./project-dossier-schemas";
import { chatKeys } from "./queries";

export const dossierKey = (projectId: string) => [...chatKeys.all, "dossier", projectId] as const;
export async function getProjectDossier(projectId: string, signal?: AbortSignal) {
  const { data } = await api.get<unknown>(
    CHAT_PROJECT_API.dossier(projectId),
    signal ? { signal } : {},
  );
  return projectDossierSchema.parse(data);
}
export function useProjectDossier(projectId: string, enabled: boolean) {
  return useQuery({
    queryKey: dossierKey(projectId),
    queryFn: ({ signal }) => getProjectDossier(projectId, signal),
    enabled,
    ...QUERY_TIMES.detail,
  });
}
