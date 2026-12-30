"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { primaryClass } from "@/components/groups/ui";
import { CategorySetPicker } from "@/components/shared/CategorySetPicker";
import { LineSymbol } from "@/components/ui/LineSymbol";
import type { CategorySet } from "@/lib/categories/category-set";
import { useStore } from "@/state/store";

/** Asked once, before a new or still unused Personal ledger opens: 80 starter categories are
 *  too many for some people and exactly what others want. */
export function CategorySetup() {
  const t = useTranslations("categorySet");
  const choose = useStore((s) => s.chooseCategorySet);
  const [set, setSet] = useState<CategorySet>("simple");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const submit = async () => {
    setBusy(true);
    setFailed(false);
    try {
      await choose(set);
    } catch {
      setFailed(true);
      setBusy(false);
    }
  };
  return (
    <main
      data-ledger-context="personal"
      className="flex min-h-[100svh] justify-center bg-bg px-5 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] pt-[calc(env(safe-area-inset-top)+1.5rem)] text-ink lg:items-center"
    >
      <form
        className="w-full max-w-[480px]"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <p className="flex items-center gap-1.5 text-[19px] font-bold tracking-tight text-primary">
          <LineSymbol emoji="🌱" size={20} /> Sprout
        </p>
        <h1 className="mt-6 text-balance text-[26px] font-bold leading-tight tracking-tight">
          {t("title")}
        </h1>
        <p className="mb-5 mt-2 text-body text-muted">{t("intro")}</p>
        <CategorySetPicker
          value={set}
          onChange={setSet}
          label={t("title")}
          hideLabel
          disabled={busy}
        />
        <p className="mt-4 text-label text-muted">{t("later")}</p>
        {failed && (
          <p role="alert" className="mt-3 text-label text-danger">
            {t("failed")}
          </p>
        )}
        <button type="submit" disabled={busy} className={`action-button mt-5 ${primaryClass}`}>
          {t(busy ? "saving" : "continue")}
        </button>
      </form>
    </main>
  );
}
