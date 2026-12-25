"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";

import { STORE_ROUTES } from "@/constants";
import { cartonsText } from "@/lib/domain/goods-count";

import { requestableLines, type ReorderProject as Project } from "../reorder-draft";
import { reorderItems, type ReorderItem } from "../reorder-items";
import { ReorderGoods } from "./reorder-goods";
import { ReorderSlip } from "./reorder-slip";

import type { Order } from "../types";

/** What the page hands the quote form of one project (composed by the app page from the design feature). */
export type ReorderProjectAction = {
  project: Project;
  lines: { designId: string; cartons: number }[];
  deliveryAddressId: string | null;
  desiredBatchCount: number | null;
  /** The project to send now: its button is the main one. */
  current: boolean;
  onSent: () => void;
};

/** One project of the old order: its goods with the cartons of this time, and beside them the request it sends. */
export function ReorderProject({
  project,
  order,
  picturesPending,
  sent,
  renderAction,
}: {
  project: Project;
  order: Pick<Order, "lines"> | undefined;
  picturesPending: boolean;
  sent: boolean;
  renderAction: (project: Project, lines: ReorderProjectAction["lines"]) => ReactNode;
}) {
  const [typed, setTyped] = useState<Readonly<Record<string, number>>>({});
  const goods = reorderItems(project.lines, order);
  const cartonsOf = ({ key, line }: ReorderItem) => typed[key] ?? line.cartons;
  const lines = requestableLines({
    ...project,
    lines: goods.map((one) => ({ ...one.line, cartons: cartonsOf(one) })),
  });
  const asked = goods.filter((one) => !one.blocked && cartonsOf(one) > 0).slice(0, lines.length);
  const possible = goods.some(({ blocked }) => !blocked);
  const heading = `reorder-${project.projectId}`;
  return (
    <section
      aria-labelledby={heading}
      className="grid gap-x-16 gap-y-8 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start"
    >
      <div className="min-w-0">
        <h2 id={heading} className="text-section mb-5 font-semibold text-balance">
          {project.projectName}
        </h2>
        <ReorderGoods
          goods={goods}
          picturesPending={picturesPending}
          cartonsOf={cartonsOf}
          onChange={(key, cartons) => setTyped((now) => ({ ...now, [key]: cartons }))}
          whyNot={({ line }) =>
            line.blockedReason === "DESIGN_NOT_APPROVED" ? (
              <Link
                href={STORE_ROUTES.design.project(project.projectId)}
                className="inline-flex min-h-11 items-center font-normal underline underline-offset-4"
              >
                Mở dự án
              </Link>
            ) : null
          }
          disabled={sent}
        />
      </div>
      {possible ? (
        <div className="min-w-0 lg:sticky lg:top-[calc(var(--header-h)+1.5rem)]">
          <ReorderSlip
            projectId={project.projectId}
            goods={asked.map((one) => {
              const { key, said, src, name, line } = one;
              const cartons = cartonsOf(one);
              const amount = line.unitsPerCarton
                ? cartonsText(cartons, cartons * line.unitsPerCarton)
                : `${cartons} thùng`;
              return { key, said, src, name, amount };
            })}
            cartons={asked.reduce((sum, one) => sum + cartonsOf(one), 0)}
            sent={sent}
          >
            {renderAction(project, lines)}
          </ReorderSlip>
        </div>
      ) : null}
    </section>
  );
}
