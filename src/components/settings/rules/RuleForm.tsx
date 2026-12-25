"use client";
import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { LoadingIndicator } from "@/components/ui/LoadingIndicator";
import { Select } from "@/components/ui/Select";
import { normalizeMerchant } from "@/lib/import/normalize";
import { rowsToRecategorize } from "@/lib/rules/match";
import { ruleName, type CategoryRulesProps, type RuleDraft, type RuleItem } from "./types";

const field =
  "min-h-11 w-full min-w-0 rounded-[10px] border border-edge bg-track px-3 py-2 text-control text-ink outline-none transition focus:border-primary";

/** Adds a rule, or edits one in place of its row. The recategorize choice only
 *  appears when it would change something, with the exact number. */
export function RuleForm({
  rule,
  categories,
  expenses,
  shared,
  disabled,
  onSubmit,
  onCancel,
}: Pick<CategoryRulesProps, "categories" | "expenses" | "shared" | "disabled"> & {
  rule?: RuleItem;
  /** Resolves true once saved, so a failed save keeps what was typed. */
  onSubmit: (draft: RuleDraft) => Promise<boolean>;
  onCancel?: () => void;
}) {
  const t = useTranslations("settingsPage.rulesPanel");
  const [merchant, setMerchant] = useState(rule ? ruleName(rule) : "");
  const [categoryId, setCategoryId] = useState(rule?.categoryId ?? "");
  const [apply, setApply] = useState(true);
  const [saving, setSaving] = useState(false);
  const matches = useMemo(
    () => rowsToRecategorize(expenses, normalizeMerchant(merchant), categoryId).length,
    [expenses, merchant, categoryId],
  );

  return (
    <form
      onSubmit={async (event) => {
        event.preventDefault();
        if (saving) return;
        setSaving(true);
        const saved = await onSubmit({
          ...(rule ? { id: rule.id } : {}),
          merchant: merchant.trim(),
          categoryId,
          apply: apply && matches > 0,
        });
        setSaving(false);
        if (saved && !rule) {
          setMerchant("");
          setCategoryId("");
        }
      }}
    >
      <fieldset disabled={disabled || saving} className="grid min-w-0 gap-3 sm:grid-cols-2">
        <label className="grid min-w-0 gap-1.5 text-label font-semibold text-muted">
          {t("merchant")}
          <input
            required
            autoFocus={!!rule}
            maxLength={120}
            value={merchant}
            onChange={(event) => setMerchant(event.target.value)}
            placeholder={t("merchantPlaceholder")}
            className={field}
          />
        </label>
        <label className="grid min-w-0 gap-1.5 text-label font-semibold text-muted">
          {t("category")}
          <Select
            required
            value={categoryId}
            onChange={(event) => setCategoryId(event.target.value)}
            className={field}
          >
            <option value="">{t("pickCategory")}</option>
            {categories.map((category) => (
              <option data-icon={category.emoji} key={category.id} value={category.id}>
                {category.label}
              </option>
            ))}
          </Select>
        </label>
        {matches > 0 && (
          <label className="flex min-h-11 items-center gap-2 text-body text-muted sm:col-span-2">
            <input
              type="checkbox"
              checked={apply}
              onChange={(event) => setApply(event.target.checked)}
              className="h-4 w-4 flex-none accent-[var(--primary)]"
            />
            <span>
              {t("applyExistingN", { count: matches })}
              {shared && ` ${t("applySplits")}`}
            </span>
          </label>
        )}
        <div className="flex flex-wrap gap-2 sm:col-span-2">
          <button
            type="submit"
            disabled={!merchant.trim() || !categoryId}
            className="action-button inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] bg-primary px-4 text-[12.5px] font-semibold text-onprimary disabled:opacity-50"
          >
            {saving && <LoadingIndicator size={14} />}
            {rule ? t("save") : t("addRule")}
          </button>
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="action-button inline-flex min-h-11 items-center justify-center rounded-[10px] border border-edge bg-card px-4 text-[12.5px] font-semibold text-ink transition hover:bg-track disabled:opacity-50"
            >
              {t("cancel")}
            </button>
          )}
        </div>
      </fieldset>
    </form>
  );
}
