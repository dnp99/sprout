"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import type { GroupSnapshot } from "@/lib/groups/dto";
import type { GroupOperation } from "@/lib/groups/validation";
import { OwnerOnlyNote } from "./OwnerOnlyNote";
import { Field, Panel, inputClass, primaryClass } from "./ui";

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
          <Field label={t("name")}>
            <input
              required
              maxLength={50}
              value={name}
              className={inputClass}
              onChange={(e) => setName(e.target.value)}
            />
          </Field>
          <button className={primaryClass} disabled={busy}>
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
