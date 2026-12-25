"use client";

import Link from "next/link";

import { STORE_ROUTES } from "@/constants";

import { useHasPermission } from "@/lib/auth/my-permissions";
import { PERM } from "@/lib/auth/permission-codes";

import { conversationForProject } from "../project-conversations";
import { CHAT_PAGE_SIZE, useMyConversations } from "../queries";

import { GoodsWindows } from "./goods-windows";
import { NoDesignYet, ProjectGoods } from "./project-goods";
import { useTalkGoods } from "./talk-picture";

import type { Good } from "../goods";
import type { ChatConversation } from "../types";
import type { ChatProjectEntry } from "./project-entry-row";
import type { ReactNode } from "react";

/** What we print, as the catalogue calls it. */
const GOODS = [
  "Ly giấy trắng",
  "Ly giấy kraft",
  "Ly nhựa PET trong",
  "Ly nhựa PP mờ",
  "Túi giấy kraft nâu",
] as const;

/** As many as stand in one row of the widest screen. */
const ON_THE_SHELF = 5;

const tile = "group block w-full text-left";

const pane =
  "big:h-44 h-36 transition-transform group-hover:-translate-y-1 motion-reduce:transition-none";

/** `goods` null: a project nothing is designed in yet. */
function Thing({ goods, name }: { goods: readonly Good[] | null; name: string }) {
  return (
    <>
      {goods ? (
        <GoodsWindows
          goods={goods}
          most={2}
          sizes="(min-width: 64rem) 208px, 40vw"
          className={pane}
        />
      ) : (
        <NoDesignYet className={pane} />
      )}
      <span className="text-note mt-2.5 block font-semibold text-pretty">{name}</span>
      {goods ? null : (
        <span className="text-note text-ink-secondary block">Chưa có bản thiết kế</span>
      )}
    </>
  );
}

/** A design project by its own designs, as on its page; one without any by the order its talk came to. */
function ProjectThing({
  project,
  talk,
}: {
  project: ChatProjectEntry;
  talk: ChatConversation | undefined;
}) {
  const ordered = useTalkGoods(talk);
  return (
    <ProjectGoods projectId={project.id}>
      {(designed) => <Thing goods={designed ?? ordered} name={project.name} />}
    </ProjectGoods>
  );
}

function Shelf({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-labelledby="chat-shelf-title" className="mt-10">
      <h2 id="chat-shelf-title" className="text-support mb-4 font-semibold">
        {title}
      </h2>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-5">{children}</ul>
    </section>
  );
}

/**
 * Things to begin with, by their pictures: the customer's own design projects, each opening its talk; before there are
 * any, the goods we print, each putting its name into the message.
 */
export function OpeningShelf({
  projects,
  onGoods,
}: {
  projects: readonly ChatProjectEntry[];
  onGoods: (name: string) => void;
}) {
  const canRead = useHasPermission(PERM.chatRead);
  const talks = useMyConversations({ page: 1, size: CHAT_PAGE_SIZE }, canRead);
  if (projects.length > 0) {
    return (
      <Shelf title="Nhắn về một dự án thiết kế">
        {projects.slice(0, ON_THE_SHELF).map((project) => (
          <li key={project.id}>
            <Link href={STORE_ROUTES.chat.project(project.id)} className={tile}>
              {talks.isLoading ? (
                <Thing goods={[]} name={project.name} />
              ) : (
                <ProjectThing
                  project={project}
                  talk={conversationForProject(talks.data?.items ?? [], project.id)}
                />
              )}
            </Link>
          </li>
        ))}
      </Shelf>
    );
  }
  return (
    <Shelf title="Chọn sản phẩm để bắt đầu">
      {GOODS.map((name) => (
        <li key={name}>
          <button type="button" onClick={() => onGoods(name)} className={tile}>
            <Thing goods={[{ src: null, said: [name] }]} name={name} />
          </button>
        </li>
      ))}
    </Shelf>
  );
}
