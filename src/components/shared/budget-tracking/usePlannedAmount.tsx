"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { BudgetAmountInput } from "@/components/shared/budget-editor/BudgetAmountInput";
import { PastMonthHint } from "@/components/shared/budget-editor/PastMonthHint";
import { ownAmount } from "@/lib/budget-family";
import { parseAmountDraft } from "@/lib/budget-plan/draft";
import type { BudgetCategoryRow } from "@/lib/budget-view";
import { formatBudgetInput, formatMoney } from "@/lib/format";
import { useStore } from "@/state/store";

/** How the open ledger saves one planned amount. Absent when the page is read-only. */
export interface BudgetPlanning {
  /** The month a change starts from, when it also reaches later months (Personal). */
  fromMonth?: string;
  limitCents: number;
  allocatedCents: number;
  save: (categoryId: string, cents: number) => Promise<void>;
}

/** Longer than a click, so nothing moves between pressing and releasing on the next row. */
const CLOSE_DELAY_MS = 200;

/** The Planned cell of one row, and the line under the row while it is edited. A family
 *  heading edits its total: the parent's own amount takes up the difference. */
export function usePlannedAmount({
  row,
  name,
  planning,
  editable,
  onStart,
}: {
  row: BudgetCategoryRow;
  name: string;
  planning?: BudgetPlanning;
  editable: boolean;
  onStart?: () => void;
}): { cell: ReactNode; message: ReactNode } {
  const t = useTranslations("budget");
  const locale = useStore((s) => s.locale);
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const field = useRef<HTMLSpanElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const committing = useRef(false);
  const editing = draft !== null;
  const wasEditing = useRef(false);
  const byKeyboard = useRef(false);

  useEffect(() => {
    if (editing && !wasEditing.current) {
      const input = field.current?.querySelector("input");
      input?.focus();
      input?.select();
    }
    // Enter and Escape keep the keyboard on this amount; clicking away does not.
    if (!editing && wasEditing.current && byKeyboard.current) trigger.current?.focus();
    wasEditing.current = editing;
  }, [editing]);

  const money = (cents: number) => formatMoney(cents, { locale });
  const close = () => {
    setDraft(null);
    setError("");
  };

  async function commit(keyboard: boolean) {
    if (draft === null || !planning || committing.current) return;
    byKeyboard.current = keyboard;
    const typed = parseAmountDraft(draft, locale);
    if (typed === null) return setError(t("checkAmounts"));
    if (typed === row.budgetCents) {
      if (keyboard) close();
      else setTimeout(close, CLOSE_DELAY_MS);
      return;
    }
    const own = ownAmount(row, typed);
    if (own === null)
      return setError(t("belowSubcategories", { amount: money(row.childrenCents ?? 0) }));
    // Lowering is always allowed, so a plan already over its limit can be brought back.
    const over = planning.allocatedCents - row.budgetCents + typed - planning.limitCents;
    if (typed > row.budgetCents && over > 0)
      return setError(t("overLimitBy", { amount: money(over), limit: money(planning.limitCents) }));
    committing.current = true;
    setSaving(true);
    setError("");
    try {
      await planning.save(row.categoryId, own);
      close();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("planSaveFailed"));
    } finally {
      committing.current = false;
      setSaving(false);
    }
  }

  const shown = row.budgetCents > 0 ? money(row.budgetCents) : null;
  if (!planning || !editable)
    return {
      cell: (
        <span className={shown ? "" : "text-muted"}>
          {shown ?? (row.coveredBy ? t("covered") : "–")}
        </span>
      ),
      message: null,
    };
  if (!editing)
    return {
      cell: (
        <button
          ref={trigger}
          type="button"
          aria-label={
            shown ? t("changeBudgetFor", { name, amount: shown }) : t("setBudgetFor", { name })
          }
          onClick={() => {
            onStart?.();
            setDraft(formatBudgetInput(row.budgetCents, locale));
          }}
          className={`relative z-10 -mr-1.5 min-h-11 rounded-[8px] px-1.5 underline decoration-dotted decoration-1 underline-offset-4 hover:bg-track lg:min-h-9 ${shown || !row.coveredBy ? "text-ink" : "text-muted"}`}
        >
          {shown ?? t(row.coveredBy ? "covered" : "setBudgetShort")}
        </button>
      ),
      message: null,
    };
  return {
    cell: (
      <span
        ref={field}
        className="relative z-10 block"
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            void commit(true);
          } else if (event.key === "Escape" && !saving) {
            byKeyboard.current = true;
            close();
          }
        }}
        onBlur={() => void commit(false)}
      >
        <BudgetAmountInput
          value={draft}
          label={t("amountFor", { name })}
          placeholder={row.coveredBy ? t("covered") : undefined}
          disabled={saving}
          onChange={(text) => {
            setDraft(text);
            setError("");
          }}
        />
      </span>
    ),
    message: error ? (
      <p role="alert" className="text-label font-medium text-danger">
        {error}
      </p>
    ) : planning.fromMonth ? (
      <PastMonthHint month={planning.fromMonth} />
    ) : null,
  };
}
