"use client";
import { ConfirmAction } from "@/components/ui/ConfirmAction";

import { formatBudgetInput, parseMoneyInput } from "@/lib/format";
import { useStore } from "@/state/store";
import { useState } from "react";
import { Trash2 } from "lucide-react";
import { useEdited } from "@/hooks/useEdited";
import { useTranslations } from "next-intl";
import type { Goal } from "@/lib/types";
import { CategoryIdentityFields } from "@/components/shared/CategoryIdentityFields";
import { useLedgerFeatures } from "@/components/shared/LedgerFeatures";

/** Create or edit a savings goal (shared by web modal + mobile screen). When
 *  `goal` is passed it edits (with a Delete action); otherwise it creates. */
export function EditGoalForm({ goal, onDone }: { goal?: Goal; onDone: () => void }) {
  const { saveGoal, removeGoal } = useLedgerFeatures();
  const t = useTranslations("goals.form");

  const locale = useStore((s) => s.locale);
  const [name, setName] = useState(goal?.name ?? "");
  const [emoji, setEmoji] = useState(goal?.emoji ?? "🎯");
  const [target, setTarget] = useState(goal ? formatBudgetInput(goal.targetCents, locale) : "");
  const [saved, setSaved] = useState(goal ? formatBudgetInput(goal.savedCents, locale) : "0");
  const [month, setMonth] = useState(goal?.targetDate ? goal.targetDate.slice(0, 7) : "");
  const [isRoundupTarget, setIsRoundupTarget] = useState(goal?.isRoundupTarget ?? false);
  const edited = useEdited({
    name: name.trim(),
    emoji: emoji.trim(),
    target: parseMoneyInput(target, locale) ?? 0,
    saved: parseMoneyInput(saved, locale) ?? 0,
    month,
    isRoundupTarget,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save() {
    const targetCents = parseMoneyInput(target, locale) ?? 0;
    const savedCents = parseMoneyInput(saved, locale) ?? 0;
    if (!name.trim()) return setError(t("errName"));
    if (!(targetCents > 0)) return setError(t("errTarget"));

    setBusy(true);
    setError("");
    try {
      await saveGoal(
        {
          name: name.trim(),
          emoji: emoji.trim() || "🎯",
          // No screen shows a colour; editing keeps the saved one.
          color: goal?.color ?? "#e7a34a",
          targetCents: targetCents,
          savedCents: Math.max(0, savedCents),
          targetDate: month ? `${month}-01` : null,
          isRoundupTarget,
        },
        goal?.id,
      );
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : t("errSave"));
      setBusy(false);
    }
  }

  async function remove() {
    if (!goal) return;
    setBusy(true);
    setError("");
    try {
      await removeGoal(goal.id);
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : t("errDelete"));
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <CategoryIdentityFields
        name={name}
        emoji={emoji}
        onName={setName}
        onEmoji={setEmoji}
        placeholder={t("namePlaceholder")}
        disabled={busy}
      />

      <div className="flex gap-3">
        <Field label={t("target")} className="flex-1">
          <Money value={target} onChange={setTarget} placeholder="5000.00" />
        </Field>
        <Field label={t("savedSoFar")} className="flex-1">
          <Money value={saved} onChange={setSaved} placeholder="0.00" />
        </Field>
      </div>

      <Field label={t("targetDate")}>
        <input
          type="month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          className={inputClass}
        />
      </Field>

      <button
        type="button"
        onClick={() => setIsRoundupTarget((v) => !v)}
        aria-pressed={isRoundupTarget}
        className="flex items-start gap-3 rounded-xl border border-track bg-card px-3 py-2.5 text-left"
      >
        <span
          className={`mt-0.5 flex h-5 w-5 flex-none items-center justify-center rounded-md border-2 ${
            isRoundupTarget ? "border-primary bg-primary text-onprimary" : "border-control bg-card"
          }`}
        >
          {isRoundupTarget ? "✓" : ""}
        </span>
        <span className="min-w-0">
          <span className="block text-[13px] font-semibold text-ink">{t("roundupTitle")}</span>
          <span className="block text-[11.5px] font-semibold text-muted">{t("roundupBody")}</span>
        </span>
      </button>

      {error && <div className="text-[13px] font-semibold text-primary-dark">{error}</div>}

      <div className="mt-1 flex flex-wrap gap-2.5 lg:flex-nowrap">
        {goal && (
          <div className="lesser-actions flex w-full lg:contents">
            <ConfirmAction
              type="button"
              onClick={remove}
              disabled={busy}
              className="action-button rounded-2xl border border-danger bg-card px-4 py-3 text-[14px] font-semibold text-danger disabled:opacity-50"
            >
              <Trash2 size={16} aria-hidden="true" />
              {t("delete")}
            </ConfirmAction>
          </div>
        )}
        <button
          type="button"
          onClick={save}
          disabled={busy || (!!goal && !edited)}
          className="action-button flex-1 rounded-2xl bg-primary py-3 text-[14px] font-semibold text-onprimary disabled:opacity-50"
        >
          {busy ? t("saving") : goal ? t("saveChanges") : t("create")}
        </button>
      </div>
    </div>
  );
}

const inputClass =
  "w-full rounded-xl border border-track bg-card px-3 py-2.5 text-[14px] font-semibold text-ink outline-none";

function Money({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="text-[15px] font-semibold text-muted">$</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        inputMode="decimal"
        placeholder={placeholder}
        className={inputClass}
      />
    </div>
  );
}

function Field({
  label,
  children,
  className = "",
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="text-[12px] font-semibold text-muted">{label}</span>
      <div className="mt-1">{children}</div>
    </label>
  );
}
