"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import type { GroupSnapshot } from "@/lib/groups/dto";
import type { GroupOperation } from "@/lib/groups/validation";
import { splitGroupName } from "@/lib/groups/group-name";
import { GroupNameField } from "./GroupNameField";
import { OwnerOnlyNote } from "./OwnerOnlyNote";
import { Panel, primaryClass } from "./ui";

export function GroupDetailsPanel({
  data,
  act,
  busy,
}: {
  data: GroupSnapshot;
  act: (op: GroupOperation) => Promise<unknown>;
  busy: boolean;
}) {
  const t = useTranslations("groups");
  const navigation = useTranslations("settingsNavigation");
  const [name, setName] = useState(data.group.name);
  // Compared as icon and label, so spacing alone never counts as a change.
  const draft = splitGroupName(name);
  const saved = splitGroupName(data.group.name);
  const changed =
    draft.label !== "" && (draft.label !== saved.label || draft.emoji !== saved.emoji);
  const active = data.members.filter((m) => m.status === "active");
  const owner = active.find((m) => m.role === "owner");
  return (
    <Panel tone="peach">
      <h2 className="font-bold">{navigation("details")}</h2>
      {data.group.role === "owner" ? (
        <form
          className="mt-4 space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            void act({ type: "settings", name, archived: !!data.group.archivedAt });
          }}
        >
          <GroupNameField value={name} onChange={setName} />
          <button
            className={`action-button ${primaryClass} min-h-12 w-full text-control`}
            disabled={busy || !changed}
          >
            {t("save")}
          </button>
        </form>
      ) : (
        <>
          <dl className="mt-3 divide-y divide-edge text-body">
            {[
              [t("name"), data.group.name],
              ...(owner ? [[t("owner"), owner.name]] : []),
              [t("members"), String(active.length)],
            ].map(([label, value]) => (
              <div key={label} className="flex items-baseline justify-between gap-4 py-2.5">
                <dt className="text-muted">{label}</dt>
                <dd className="min-w-0 break-words text-right font-semibold text-ink">{value}</dd>
              </div>
            ))}
          </dl>
          <OwnerOnlyNote data={data} action="rename" />
        </>
      )}
      <p className="mt-4 text-meta text-muted">{t("separate")}</p>
    </Panel>
  );
}
