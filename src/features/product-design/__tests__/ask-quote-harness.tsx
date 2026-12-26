import { ProjectQuoteDialog } from "../components/project-quote-dialog";
import { useProjectAsk } from "../components/use-project-ask";

import type { Design, DesignProject } from "../types";

/** The ask for a quote as the project's page has it: a button on each approved design, and the one dialog. */
export function AskQuote({
  project,
  designs = project.designs,
}: {
  project: DesignProject;
  designs?: readonly Design[];
}) {
  const { onAsk, dialog } = useProjectAsk(project, null);
  const approved = designs.filter(({ status }) => status === "APPROVED");
  return (
    <>
      {onAsk
        ? approved.map((design) => (
            <button key={design.id} type="button" onClick={() => onAsk(design)}>
              Xin báo giá: {design.name}
            </button>
          ))
        : null}
      {dialog ? <ProjectQuoteDialog designs={designs} {...dialog} /> : null}
    </>
  );
}
