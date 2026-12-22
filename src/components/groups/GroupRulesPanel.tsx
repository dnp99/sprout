"use client";
import { useMemo } from "react";
import { CategoryRules } from "@/components/settings/rules/CategoryRules";
import { groupCategoryLabel } from "@/lib/groups/category-tree";
import type { GroupSnapshot } from "@/lib/groups/dto";
import type { GroupOperation } from "@/lib/groups/validation";
import { groupHistory } from "@/lib/rules/history";
import type { GroupSaveResult } from "@/state/groups";
import { Panel } from "./ui";

/** The group's side of the shared rules screen. Rules are shared settings, so
 *  every member sees and changes the same ones. */
export function GroupRulesPanel({
  data,
  run,
  busy,
}: {
  data: GroupSnapshot;
  run: (op: GroupOperation) => Promise<GroupSaveResult | null>;
  busy: boolean;
}) {
  // The full ledger, not the page on screen, or older choices would be missed.
  const entries = data.reportEntries ?? data.entries;
  const categories = useMemo(
    () =>
      data.categories
        .filter((c) => !c.archived)
        .map((c) => ({ ...c, label: groupCategoryLabel(data.categories, c.id) })),
    [data.categories],
  );
  const history = useMemo(() => groupHistory(entries, data.categories), [entries, data.categories]);
  const expenses = useMemo(
    () => entries.filter((entry) => entry.kind === "expense" && !entry.voidedAt),
    [entries],
  );
  return (
    <Panel>
      <CategoryRules
        shared
        categories={categories}
        rules={data.merchantRules ?? []}
        history={history}
        expenses={expenses}
        disabled={busy || !!data.group.archivedAt}
        onSave={async ({ apply, ...draft }) => {
          const result = await run({ type: "merchantRule", ...draft, ...(apply && { apply }) });
          return result?.applied ?? 0;
        }}
        onDelete={async (id) => {
          await run({ type: "merchantRuleDelete", id });
        }}
      />
    </Panel>
  );
}
