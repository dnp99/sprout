"use client";
import { useMemo, useState } from "react";
import { ChevronRight, Tags } from "lucide-react";
import { useTranslations } from "next-intl";
import { SearchDialog } from "@/components/shared/SearchDialog";
import { IconAction } from "@/components/ui/IconAction";
import { LoadingIndicator } from "@/components/ui/LoadingIndicator";
import { merchantKey } from "@/lib/import/normalize";
import { earlierAnswersInUse, learnedMerchants, outdatedRules } from "@/lib/rules/history";
import { MerchantRow } from "./MerchantRow";
import { RuleForm } from "./RuleForm";
import { ruleName, type CategoryRulesProps, type RuleDraft } from "./types";

/** Enough to recognize how it works; search reaches the rest, however many. */
const LEARNED_SHOWN = 10;
const NONE: never[] = [];

const textButton =
  "min-h-11 flex-none rounded-[10px] px-3 text-[12.5px] font-semibold text-primary transition hover:bg-primary-soft disabled:opacity-50";
const summary =
  "flex min-h-11 cursor-pointer items-center gap-2 text-body font-medium text-muted [&::-webkit-details-marker]:hidden";
const chevron = "flex-none transition-transform group-open:rotate-90 motion-reduce:transition-none";

/** Settings → Categorization rules, the same screen in both ledgers: the rules
 *  people made, then (closed) what Sprout works out from past transactions. */
export function CategoryRules({
  categories,
  rules,
  history,
  earlier = NONE,
  expenses,
  onSave,
  onDelete,
  loading = false,
  disabled = false,
  shared = false,
}: CategoryRulesProps) {
  const t = useTranslations("settingsPage.rulesPanel");
  const navigation = useTranslations("settingsNavigation");
  const [query, setQuery] = useState("");
  const [editingId, setEditingId] = useState<string>();
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const categoryById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const outdated = useMemo(() => outdatedRules(rules, history), [rules, history]);
  const learned = useMemo(() => {
    const ruled = new Set(rules.map((rule) => merchantKey(rule.pattern)));
    return [...learnedMerchants(history).values()].filter(
      (item) => !ruled.has(item.pattern) && categoryById.has(item.categoryId),
    );
  }, [rules, history, categoryById]);
  const older = useMemo(
    () =>
      earlierAnswersInUse(earlier, rules, history)
        .filter((item) => categoryById.has(item.categoryId))
        .map((item) => ({ ...item, label: ruleName(item) })),
    [earlier, rules, history, categoryById],
  );

  const needle = query.trim().toLowerCase();
  const matches = (name: string, categoryId: string | null) =>
    !needle ||
    name.toLowerCase().includes(needle) ||
    !!categoryById
      .get(categoryId ?? "")
      ?.label.toLowerCase()
      .includes(needle);
  const shownRules = rules.filter((rule) => matches(ruleName(rule), rule.categoryId));
  // Older answers can run to hundreds, so they only appear when looked for.
  const foundLearned = needle
    ? [...learned, ...older].filter((item) => matches(item.label, item.categoryId))
    : learned;
  const shownLearned = foundLearned.slice(0, LEARNED_SHOWN);

  async function perform(work: () => Promise<string>): Promise<boolean> {
    setStatus("");
    setError("");
    setBusy(true);
    try {
      setStatus(await work());
      return true;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("errGeneric"));
      return false;
    } finally {
      setBusy(false);
    }
  }
  const save = (draft: RuleDraft) =>
    perform(async () => {
      const applied = await onSave(draft);
      setEditingId(undefined);
      return applied ? t("appliedN", { count: applied }) : t("ruleSaved");
    });
  const locked = disabled || busy;
  const form = { categories, expenses, shared, disabled: locked, onSubmit: save };

  return (
    <>
      <div className="flex items-center gap-2">
        <Tags size={16} strokeWidth={2} className="text-primary" aria-hidden="true" />
        <h2 className="text-[15px] font-bold text-ink">{t("title")}</h2>
      </div>
      <p className="mt-1.5 text-body text-muted">
        {t("intro")}
        {shared && ` ${t("sharedNote")}`}
      </p>
      <details className="group mt-1">
        <summary className={summary}>
          <ChevronRight size={14} className={chevron} aria-hidden="true" />
          {navigation("ruleHelp")}
        </summary>
        <p className="mb-2 text-body text-muted">{t("scope")}</p>
      </details>

      <div className="mt-3">
        <RuleForm {...form} />
      </div>
      {error && (
        <p role="alert" className="mt-2 text-body text-danger">
          {error}
        </p>
      )}
      <p role="status" className="text-body text-green">
        {status}
      </p>

      <div className="mt-4 border-t border-edge pt-3">
        {loading ? (
          <p className="flex items-center gap-2 py-2 text-body text-muted">
            <LoadingIndicator />
            {t("loading")}
          </p>
        ) : (
          <>
            {rules.length + learned.length + older.length > 0 && (
              <SearchDialog query={query} onQueryChange={setQuery} placeholder={t("searchRules")} />
            )}
            <h3 className="mt-3 text-label font-semibold text-muted">
              {t("yourRules", { count: rules.length })}
            </h3>
            {rules.length === 0 ? (
              <p className="py-2 text-body text-muted">{t("empty")}</p>
            ) : shownRules.length === 0 ? (
              <p className="py-2 text-body text-muted">{t("noMatches")}</p>
            ) : (
              <ul>
                {shownRules.map((rule) => {
                  const name = ruleName(rule);
                  const now = categoryById.get(outdated.get(rule.pattern) ?? "");
                  if (rule.id === editingId)
                    return (
                      <li key={rule.id} className="border-t border-edge py-3 first:border-t-0">
                        <RuleForm {...form} rule={rule} onCancel={() => setEditingId(undefined)} />
                      </li>
                    );
                  return (
                    <MerchantRow
                      key={rule.id}
                      merchant={name}
                      category={categoryById.get(rule.categoryId ?? "")}
                      fallback={t("categoryDeleted")}
                      actions={
                        <>
                          <IconAction
                            action="edit"
                            label={t("editRule", { merchant: name })}
                            disabled={locked}
                            onClick={() => setEditingId(rule.id)}
                          />
                          <IconAction
                            action="delete"
                            confirm
                            label={t("deleteRule", { merchant: name })}
                            disabled={locked}
                            onClick={() =>
                              void perform(async () => {
                                await onDelete(rule.id);
                                return t("ruleDeleted");
                              })
                            }
                          />
                        </>
                      }
                    >
                      {now && (
                        <div className="flex flex-wrap items-center gap-x-1 pl-9">
                          <span className="text-meta text-ink">
                            {t("nowUse", { category: now.label })}
                          </span>
                          <button
                            type="button"
                            disabled={locked}
                            aria-label={t("updateRule", { merchant: name, category: now.label })}
                            onClick={() =>
                              void save({
                                id: rule.id,
                                merchant: name,
                                categoryId: now.id,
                                apply: false,
                              })
                            }
                            className={textButton}
                          >
                            {t("update")}
                          </button>
                        </div>
                      )}
                    </MerchantRow>
                  );
                })}
              </ul>
            )}
            {shownLearned.length > 0 && (
              <details
                className="group mt-2 border-t border-edge pt-1"
                // A search should show what it found, not hide it.
                open={needle ? true : undefined}
              >
                <summary className={summary}>
                  <ChevronRight size={14} className={chevron} aria-hidden="true" />
                  {t("learnedTitle")}
                </summary>
                <p className="text-body text-muted">{t("learnedHint")}</p>
                <ul>
                  {shownLearned.map((item) => (
                    <MerchantRow
                      key={item.pattern}
                      merchant={item.label}
                      category={categoryById.get(item.categoryId)}
                      actions={
                        <button
                          type="button"
                          disabled={locked}
                          aria-label={t("makeRuleFor", { merchant: item.label })}
                          onClick={() =>
                            void save({
                              merchant: item.label,
                              categoryId: item.categoryId,
                              apply: false,
                            })
                          }
                          className={textButton}
                        >
                          {t("makeRule")}
                        </button>
                      }
                    />
                  ))}
                </ul>
                {foundLearned.length > LEARNED_SHOWN && (
                  <p className="border-t border-edge pt-3 text-body text-muted">
                    {t(needle ? "learnedNarrow" : "learnedMore")}
                  </p>
                )}
              </details>
            )}
          </>
        )}
      </div>
    </>
  );
}
