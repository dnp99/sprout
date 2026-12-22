"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { useShallow } from "zustand/react/shallow";
import { categoryLabel } from "@/lib/categories/labels";
import { personalHistory } from "@/lib/rules/history";
import { useStore } from "@/state/store";
import { CategoryRules } from "./rules/CategoryRules";
import type { RuleDraft, RuleItem } from "./rules/types";

interface Saved {
  rules: RuleItem[];
  /** Answers older versions saved automatically. */
  earlier: RuleItem[];
}

/** Personal's side of the shared rules screen: private rules over `/api/rules`. */
export function RulesPanel() {
  const t = useTranslations("settingsPage.rulesPanel");
  const { categories, transactions, refresh } = useStore(
    useShallow((s) => ({
      categories: s.categories,
      transactions: s.transactions,
      refresh: s.refresh,
    })),
  );
  const [saved, setSaved] = useState<Saved>({ rules: [], earlier: [] });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const request = useCallback(
    async (url: string, method = "GET", body?: unknown) => {
      const res = await fetch(url, {
        method,
        ...(body
          ? { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }
          : {}),
      });
      const result = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(result.error ?? t("errGeneric"));
      return result;
    },
    [t],
  );
  const fetchRules = useCallback(async () => (await request("/api/rules")) as Saved, [request]);
  useEffect(() => {
    let active = true;
    fetchRules()
      .then((loaded) => active && setSaved(loaded))
      .catch((cause: Error) => active && setLoadError(cause.message))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [fetchRules]);

  async function save({ id, ...draft }: RuleDraft) {
    const { applied = 0 } = await request(
      id ? `/api/rules/${id}` : "/api/rules",
      id ? "PATCH" : "POST",
      draft,
    );
    const [loaded] = await Promise.all([fetchRules(), applied > 0 ? refresh() : undefined]);
    setSaved(loaded);
    return applied as number;
  }

  const options = useMemo(
    () => categories.map((c) => ({ ...c, label: categoryLabel(categories, c) })),
    [categories],
  );
  const history = useMemo(() => personalHistory(transactions), [transactions]);
  const expenses = useMemo(
    () => transactions.filter((txn) => txn.amountCents < 0 && !txn.excludeFromBudget),
    [transactions],
  );
  return (
    <div data-cozy-surface="peach" className="rounded-[14px] border border-edge bg-card p-4 sm:p-5">
      {loadError && (
        <p role="alert" className="mb-3 text-body text-danger">
          {loadError}
        </p>
      )}
      <CategoryRules
        categories={options}
        rules={saved.rules}
        earlier={saved.earlier}
        history={history}
        expenses={expenses}
        loading={loading}
        onSave={save}
        onDelete={async (id) => {
          await request(`/api/rules/${id}`, "DELETE");
          setSaved(await fetchRules());
        }}
      />
    </div>
  );
}
