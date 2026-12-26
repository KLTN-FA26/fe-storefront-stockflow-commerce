import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { renderWithProviders, signIn, signOut } from "@/test/render";

import { addDesignToProject, createProject } from "../api";
import { DraftPictures } from "../components/design-picture";
import { SubmitPickerDialog } from "../components/studio/submit-picker-dialog";
import { browserFiles, pictureOf } from "./browser-files";
import { cupWithText, designBackend } from "./design-backend";
import { TEST_FONTS } from "./fixtures";
import { everythingSeen } from "./seen";

import type { DrawDesign } from "../draft-pictures";

let files: ReturnType<typeof browserFiles>;
let backend: Awaited<ReturnType<typeof designBackend>>;

beforeEach(async () => {
  everythingSeen();
  files = browserFiles();
  signIn();
  backend = await designBackend();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  signOut();
});

it("shows every draft of the project by what is drawn on it, and sends only what is ticked", async () => {
  const project = await createProject({ name: "Quán Hoa" });
  const drafts = [await cupWithText(backend.store), await cupWithText(backend.store)];
  for (const id of drafts) await addDesignToProject(project.id, id);
  const draw: DrawDesign = async (_reads, id) => ({ picture: pictureOf(id), whole: true });
  const onStart = vi.fn(async () => false);

  renderWithProviders(
    <DraftPictures draw={draw}>
      <SubmitPickerDialog
        projectId={project.id}
        currentId={drafts[0]!}
        open
        onOpenChange={() => {}}
        onStart={onStart}
        busy={false}
        fonts={TEST_FONTS}
      />
    </DraftPictures>,
  );

  await screen.findAllByRole("checkbox", {}, { timeout: 4000 });
  const cards = screen.getAllByRole("listitem");
  expect(cards).toHaveLength(2);
  const drawn = async (card: HTMLElement) => {
    const { src } = await within(card).findByRole<HTMLImageElement>("img", {}, { timeout: 4000 });
    return files.textAt(src);
  };
  expect((await Promise.all(cards.map(drawn))).sort()).toEqual([...drafts].sort());

  const send = screen.getByRole("button", { name: /^Gửi duyệt/ });
  expect(send).toBeDisabled();
  await userEvent.click(within(cards[1]!).getByRole("checkbox"));
  await userEvent.click(send);
  await waitFor(() => expect(onStart).toHaveBeenCalledTimes(1));
});
