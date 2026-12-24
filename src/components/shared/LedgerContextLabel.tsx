"use client";

import { useTranslations } from "next-intl";
import { GroupEmoji, PersonalEmoji } from "@/components/ui/LedgerEmoji";
import { splitGroupName } from "@/lib/groups/group-name";

/** Explicit identity survives palette changes and does not rely on color alone. */
export function LedgerContextLabel({ group = false, name }: { group?: boolean; name?: string }) {
  const t = useTranslations("groups");
  const label = name && splitGroupName(name).label;
  return (
    <div className="flex min-w-0 items-center gap-1.5 text-[11px] font-medium leading-5 text-muted">
      {group ? <GroupEmoji name={name} size={14} /> : <PersonalEmoji size={14} />}
      <span className="truncate" title={group && label ? label : undefined}>
        {group && label
          ? t("groupContext", { name: label })
          : t(group ? "groupSpace" : "personalSpace")}
      </span>
    </div>
  );
}
