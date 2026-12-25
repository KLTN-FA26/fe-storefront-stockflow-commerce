import { Check, Circle } from "lucide-react";

import { cn } from "@/lib/cn";

import { PASSWORD_RULES } from "../password-rules";

/** What a new password needs, under its field: each takes its full ink and a tick once what is typed has it. */
export function PasswordRules({ typed }: { typed: string }) {
  const met = PASSWORD_RULES.filter((rule) => rule.met(typed)).length;
  return (
    <div>
      <ul
        id="password-rules"
        aria-label="Mật khẩu mới cần có"
        className="text-support grid grid-cols-2 gap-x-6 gap-y-1"
      >
        {PASSWORD_RULES.map((rule) => {
          const has = rule.met(typed);
          const Mark = has ? Check : Circle;
          return (
            <li
              key={rule.says}
              data-met={has}
              className={cn(
                "flex items-center gap-2.5 transition-colors motion-reduce:transition-none",
                has ? "text-ink-primary" : "text-ink-secondary",
              )}
            >
              <Mark
                aria-hidden="true"
                className={cn("size-4 shrink-0", has ? "text-accent stroke-3" : "stroke-1")}
              />
              {rule.says}
            </li>
          );
        })}
      </ul>
      <p aria-live="polite" className="sr-only">
        {typed ? `Đã có ${met} trên ${PASSWORD_RULES.length} điều` : null}
      </p>
    </div>
  );
}
