"use client";

import { useSearchParams } from "next/navigation";

import { STORE_ROUTES } from "@/constants";
import { LauncherError, LauncherFrame } from "@/features/product-design/components/launcher-states";
import { describeDesignError } from "@/features/product-design/errors";

/** A render error (or a chunk that did not load) of the launcher: back to the variant's page, or the list. */
export default function NewDesignError({ error, reset }: { error: Error; reset: () => void }) {
  const variant = useSearchParams()?.get("variant")?.trim();
  return (
    <LauncherFrame>
      <LauncherError
        title="Không bắt đầu được thiết kế"
        message={describeDesignError(error)}
        onRetry={() => reset()}
        backHref={variant ? STORE_ROUTES.catalog.detail(variant) : STORE_ROUTES.design.projects}
        {...(variant ? {} : { backLabel: "Về dự án thiết kế" })}
      />
    </LauncherFrame>
  );
}
