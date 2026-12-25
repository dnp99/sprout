"use client";

import { Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { ConfirmAction } from "@/components/ui/ConfirmAction";
import { Select } from "@/components/ui/Select";
import { Toggle } from "@/components/ui/controls";
import { useToast } from "@/components/ui/Toast";
import { DEFAULT_PERSONAL_PREFS, type PersonalPrefs } from "@/lib/group-personal/dto";
import { groupFetch } from "@/state/groups";
import { useStore } from "@/state/store";
import { Panel, dangerClass, inputClass } from "./ui";

type Summary = { prefs: PersonalPrefs; linkedCount: number };

/** Group Settings → "My Personal ledger" (plan 036). Only the signed-in member
 * sees or changes these, and turning anything off never deletes existing copies. */
export function GroupPersonalSettings({
  groupId,
  onChanged,
}: {
  groupId: string;
  onChanged: () => void;
}) {
  const t = useTranslations("groupPersonal");
  const groups = useTranslations("groups");
  const { showToast } = useToast();
  const categories = useStore((s) => s.categories);
  const refreshPersonal = useStore((s) => s.refresh);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [busy, setBusy] = useState(false);
  const url = `/api/groups/${groupId}/personal`;

  useEffect(() => {
    let live = true;
    groupFetch<Summary>(url)
      .then((s) => live && setSummary(s))
      .catch(() => live && setSummary({ prefs: DEFAULT_PERSONAL_PREFS, linkedCount: 0 }));
    return () => {
      live = false;
    };
  }, [url]);

  const send = async (method: "PUT" | "DELETE", body?: PersonalPrefs) => {
    setBusy(true);
    try {
      const res = await fetch(url, {
        method,
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? groups("failed"));
      return data;
    } catch (e) {
      showToast(e instanceof Error ? e.message : groups("failed"), "error");
      return null;
    } finally {
      setBusy(false);
    }
  };
  const save = async (patch: Partial<PersonalPrefs>) => {
    if (!summary) return;
    const next = { ...summary.prefs, ...patch };
    setSummary({ ...summary, prefs: next });
    const saved = (await send("PUT", next)) as Summary | null;
    if (saved) {
      setSummary(saved);
      showToast(groups("saved"));
      onChanged();
    } else setSummary(summary);
  };

  const prefs = summary?.prefs ?? DEFAULT_PERSONAL_PREFS;
  const row = (
    label: string,
    hint: string,
    key: "showOption" | "lastChecked" | "addFromOthers",
    nested = false,
  ) => (
    <div
      className={`flex min-h-11 items-center justify-between gap-3 py-2 ${nested ? "pl-5" : ""}`}
    >
      <div className="min-w-0">
        <p className="text-sm text-ink">{label}</p>
        <p className="mt-0.5 text-meta text-muted">{hint}</p>
      </div>
      <Toggle on={prefs[key]} label={label} onClick={() => void save({ [key]: !prefs[key] })} />
    </div>
  );
  return (
    <Panel tone="mint">
      <h2 className="font-bold">{t("settingsTitle")}</h2>
      <p className="mt-1 text-xs text-muted">{t("settingsHint")}</p>
      <fieldset disabled={!summary || busy} className="mt-3 min-w-0 divide-y divide-edge">
        {row(t("showOption"), t("showOptionHint"), "showOption")}
        {/* Indented: it sets how the box above starts, and means nothing without it. */}
        {prefs.showOption &&
          row(t("checkedByDefault"), t("checkedByDefaultHint"), "lastChecked", true)}
        {row(t("addFromOthers"), t("addFromOthersHint"), "addFromOthers")}
        <label className="grid gap-1.5 py-3 text-[12px] font-semibold text-muted">
          {t("defaultCategory")}
          <span className="text-meta font-normal">{t("defaultCategoryHint")}</span>
          <Select
            aria-label={t("defaultCategory")}
            value={prefs.defaultCategoryId ?? ""}
            onChange={(e) => void save({ defaultCategoryId: e.target.value || null })}
            className={inputClass}
          >
            <option value="">{t("noDefault")}</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id} data-icon={c.emoji}>
                {c.name}
              </option>
            ))}
          </Select>
        </label>
      </fieldset>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
        <span className="min-w-0 grow basis-60 text-xs text-muted">
          {t("linkedCount", { count: summary?.linkedCount ?? 0 })}
          {!!summary?.linkedCount && <> · {t("removeLinkedMessage")}</>}
        </span>
        {!!summary?.linkedCount && (
          <ConfirmAction
            className={`action-button ${dangerClass}`}
            disabled={busy}
            aria-label={t("removeLinked")}
            onClick={async () => {
              const result = (await send("DELETE")) as { removed: number } | null;
              if (!result) return;
              setSummary({ ...summary, linkedCount: 0 });
              showToast(t("removedLinked", { count: result.removed }));
              void refreshPersonal();
              onChanged();
            }}
          >
            <Trash2 size={15} strokeWidth={2} aria-hidden />
            {t("removeLinked")}
          </ConfirmAction>
        )}
      </div>
    </Panel>
  );
}
