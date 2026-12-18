"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { STORE_ROUTES } from "@/constants";
import { useSignedIn } from "@/lib/auth/use-signed-in";

import { createKeyFor, forgetCreateKey, hasCreateKey, isRetryableWithSameKey } from "../create-key";
import { describeLauncherError, isFutileToRetry, isProjectRefusal } from "../errors";
import { useCreateDesign } from "../mutations";
import { useDraftCount, usePrintConfig, useResumableDraft } from "../queries";
import { optionOf, type PrintOption } from "../print-option-schema";
import { defaultDesignName, isPrintConfigUsable } from "../selectors";
import type { Design } from "../types";
import {
  LauncherDraftLimit,
  LauncherError,
  LauncherFrame,
  LauncherLoading,
  LauncherNoPrintConfig,
  LauncherResume,
  LauncherSignIn,
} from "./launcher-states";
import { LauncherPrintChoice } from "./launcher-print-choice";

/**
 * The print choice of the launch: the one the link names when the template offers it, the only one when there is
 * one, `null` when there is none (a v1 draft), `undefined` while the customer has to pick.
 */
function launcherChoice(
  options: readonly PrintOption[],
  params: URLSearchParams | null,
): PrintOption | null | undefined {
  if (options.length === 0) return null;
  const methodCode = params?.get("method")?.trim();
  const layout = params?.get("layout")?.trim();
  const named = methodCode && layout ? optionOf(options, { methodCode, layout }) : undefined;
  if (named) return named;
  return options.length === 1 ? options[0] : undefined;
}

/**
 * `/design/new?variant=` (spec 2026-11-09 §6.2; by variant since kltn-docs 13 chốt lại 2026-12-02), checked in order:
 * signed in; (the desktop gate sits in the layout, so a phone never gets here); the variant has a usable print
 * configuration (`isPrintConfigUsable`); fewer than 50 drafts; then create the draft and open its studio.
 */
export function NewDesignScreen({ variant }: { variant: string }) {
  const { replace } = useRouter();
  // `?project=` makes the new design join that project (a project page's "Tạo bản mới"); the route
  // reads only `variant`, so the screen reads this one itself.
  const searchParams = useSearchParams();
  const projectId = searchParams?.get("project")?.trim() || undefined;
  const signedIn = useSignedIn();
  // One Idempotency-Key per link, the print choice it names included: the same key with a different body is a 422
  // (FE-02 §1.4). A single option is not on the link, but it is the same every time.
  const linked = [searchParams?.get("method"), searchParams?.get("layout")].map(
    (part) => part?.trim() ?? "",
  );
  const key = `${variant}+${projectId ?? ""}+${linked.join("/")}`;
  // "Tạo bản mới" was chosen on the prompt for an untouched draft of this variant (S08-11). A create of this link already
  // under way in this tab (a reload before the redirect) is never second-guessed: the draft it makes is untouched too.
  const [fresh, setFresh] = useState(false);
  const [creating] = useState(() => hasCreateKey(key));
  const config = usePrintConfig(variant, signedIn === true);
  const printable = config.data && isPrintConfigUsable(config.data) ? config.data : null;
  // FE-02 §A2 (SF-2): the print choice, on the link (`&method=&layout=`) so a reload replays the same create. One
  // option needs no asking; none starts a v1 draft the studio says cannot be sent ("Chưa có cách in").
  const choice = launcherChoice(printable?.printOptions ?? [], searchParams);
  const choiceDecided = printable !== null && choice !== undefined;
  const sku = printable?.sku ?? "";
  const count = useDraftCount(printable !== null);
  const create = useCreateDesign();
  const resumable = useResumableDraft(
    sku,
    projectId,
    printable !== null && !fresh && !creating && create.isIdle,
  );
  const undecided = !fresh && !creating && resumable.status !== "none";
  // The in-flight create of this visit, by link: a re-run effect (StrictMode) reuses it.
  const attempt = useRef<{ key: string; promise: Promise<Design> } | null>(null);
  // A create that lands after the customer left the launcher opens nothing.
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const limit = count.data?.limit;
  const full = count.data !== undefined && count.data.drafts >= count.data.limit;
  const { mutateAsync } = create;
  // The variant page's title already names the variant ("Product · variant"): it is the default name as it is.
  const name = printable ? defaultDesignName(printable.product.title, "") : null;
  // Decided before the create starts: the create itself fills the 50th slot and refreshes the count.
  const ready = name !== null && choiceDecided && count.data !== undefined && !full && !undecided;

  const start = useCallback(
    (force: boolean) => {
      if (name === null) return;
      if (!force && attempt.current?.key === key) return;
      // The key outlives a reload (sessionStorage): a reload before the redirect replays this create.
      const idempotencyKey = createKeyFor(key);
      const printChoice = choice
        ? { methodCode: choice.methodCode, layout: choice.printLayout }
        : undefined;
      const promise = mutateAsync({
        variantSlug: variant,
        name,
        projectId,
        idempotencyKey,
        printChoice,
      });
      attempt.current = { key, promise };
      promise.then(
        (design) => {
          // The visit is over: the next one to this link is a new design.
          forgetCreateKey(key);
          if (mounted.current) replace(STORE_ROUTES.design.detail(design.id));
        },
        (error: unknown) => {
          // The BE keeps a 4xx for the key and would replay it; only a failure a retry can get past
          // (network, 5xx) or one still in progress keeps the key. Shown from the mutation's error.
          if (!isRetryableWithSameKey(error)) forgetCreateKey(key);
        },
      );
    },
    [key, name, mutateAsync, variant, projectId, replace, choice],
  );

  useEffect(() => {
    if (ready) start(false);
  }, [ready, start]);

  const productHref = STORE_ROUTES.catalog.detail(variant);
  // Only a read with no answer yet stops the launcher: a failed re-read keeps what it answered.
  const configFailed = config.isError && config.data === undefined;
  const countFailed = count.isError && count.data === undefined;
  // The print choice is the one wide step (several cards side by side); every other state is a centred box.
  let choosing = false;
  const body = (() => {
    if (signedIn === undefined) return <LauncherLoading label="Đang chuẩn bị thiết kế…" />;
    if (!signedIn) return <LauncherSignIn from={STORE_ROUTES.design.newFor(variant, projectId)} />;
    if (create.isError || (create.isIdle && (configFailed || countFailed))) {
      const retry = create.isError
        ? () => start(true)
        : () => void (configFailed ? config.refetch() : count.refetch());
      // The project refused the design (full, closed): trying again cannot help, the page can.
      const refused = create.isError && projectId !== undefined && isProjectRefusal(create.error);
      // A 4xx the BE stores for the key is answered the same on every try: no retry, Sales is the way on.
      const hopeless = create.isError && isFutileToRetry(create.error);
      return (
        <LauncherError
          title="Không bắt đầu được thiết kế"
          message={describeLauncherError(
            create.error ?? (configFailed ? config.error : count.error),
            { chat: hopeless && !refused },
          )}
          {...(refused || hopeless ? {} : { onRetry: retry })}
          retrying={create.isPending || config.isFetching || count.isFetching}
          backHref={refused ? STORE_ROUTES.design.project(projectId) : productHref}
          {...(refused ? { backLabel: "Về dự án" } : { chatVariantSlug: variant })}
        />
      );
    }
    if (config.isPending) return <LauncherLoading label="Đang kiểm tra quy cách…" />;
    if (printable === null) {
      return (
        <LauncherNoPrintConfig
          backHref={productHref}
          unavailable={config.data !== null}
          variantSlug={variant}
        />
      );
    }
    if (create.isIdle && undecided) {
      if (resumable.status === "found") {
        return (
          <LauncherResume
            name={resumable.draft.name}
            onContinue={() => replace(STORE_ROUTES.design.detail(resumable.draft.id))}
            onNew={() => setFresh(true)}
          />
        );
      }
      return <LauncherLoading label="Đang kiểm tra bản nháp…" />;
    }
    if (create.isIdle && full && limit !== undefined) return <LauncherDraftLimit limit={limit} />;
    if (create.isIdle && choice === undefined) {
      choosing = true;
      return (
        <LauncherPrintChoice
          options={printable.printOptions}
          template={printable.template}
          productTitle={printable.product.title}
          sku={printable.sku}
          backHref={productHref}
          onPick={(option) =>
            replace(
              STORE_ROUTES.design.newFor(variant, projectId, {
                methodCode: option.methodCode,
                layout: option.printLayout,
              }),
            )
          }
        />
      );
    }
    if (create.isSuccess) return <LauncherLoading label="Đang mở trình thiết kế…" />;
    return <LauncherLoading label="Đang tạo thiết kế…" />;
  })();

  return <LauncherFrame wide={choosing}>{body}</LauncherFrame>;
}
