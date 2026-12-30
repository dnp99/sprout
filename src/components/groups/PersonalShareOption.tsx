"use client";

import { Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId } from "react";
import { Select } from "@/components/ui/Select";
import { transactionInputClass } from "@/components/shared/TransactionEntryForm";
import { useFormatters } from "@/i18n/useFormatters";
import { personalAmountCents, type ShareBasis } from "@/lib/group-personal/share";
import type { Category } from "@/lib/types";

/** Plan 036: the highlighted "Add my share to Personal" card under the split
 * preview. Presentational — the form owns the choice and sends it on save. */
export function PersonalShareOption({
  basis,
  enabled,
  onEnabledChange,
  categoryId = "",
  onCategoryChange,
  categories = [],
  disabled,
  incomplete = false,
  splitIssue = false,
}: {
  basis: ShareBasis | null;
  enabled: boolean;
  onEnabledChange: (enabled: boolean) => void;
  categoryId?: string;
  /** Left out when several purchases move: each keeps its own category. */
  onCategoryChange?: (id: string) => void;
  categories?: Pick<Category, "id" | "name" | "emoji">[];
  disabled?: boolean;
  /** No amount yet: prompt for one instead of blaming the split rules. */
  incomplete?: boolean;
  /** This record's own split needs fixing, not the group's rules. */
  splitIssue?: boolean;
}) {
  const t = useTranslations("groupPersonal");
  const fmt = useFormatters();
  const checkboxId = useId();
  const unavailable = !basis || basis.shareCents <= 0;
  const percent = (weight: number) =>
    new Intl.NumberFormat(fmt.locale, { style: "percent", maximumFractionDigits: 2 }).format(
      weight / 10000,
    );
  return (
    <section
      data-personal-share=""
      className="rounded-[14px] border border-primary bg-primary-soft p-3"
    >
      <div className="flex min-h-11 items-start gap-3">
        <span className="relative mt-0.5 flex h-5 w-5 flex-none items-center justify-center">
          <input
            id={checkboxId}
            type="checkbox"
            checked={enabled && !unavailable}
            disabled={disabled || unavailable}
            onChange={(e) => onEnabledChange(e.target.checked)}
            className="peer h-5 w-5 appearance-none rounded-[6px] border border-primary bg-card checked:bg-primary disabled:opacity-50"
          />
          <Check
            size={14}
            strokeWidth={3}
            aria-hidden
            className="pointer-events-none absolute hidden text-onprimary peer-checked:block"
          />
        </span>
        <label htmlFor={checkboxId} className="min-w-0 flex-1 cursor-pointer">
          <span className="block text-sm font-semibold text-ink">{t("optionLabel")}</span>
          <span className="block text-xs text-muted">
            {incomplete
              ? t("enterAmount")
              : unavailable
                ? t(splitIssue ? "fixCustomSplit" : "unavailable")
                : t("optionDetail", {
                    amount: fmt.money(personalAmountCents(basis)),
                    percent: percent(basis.weight),
                    total: fmt.money(basis.totalCents),
                    source: t(basis.source === "saved" ? "sourceSaved" : "sourceEstimate"),
                  })}
          </span>
        </label>
      </div>
      {onCategoryChange && enabled && !unavailable && (
        <label className="mt-2 grid gap-1.5 text-[12px] font-semibold text-muted">
          {t("personalCategory")}
          <Select
            aria-label={t("personalCategory")}
            value={categoryId}
            disabled={disabled}
            onChange={(e) => onCategoryChange(e.target.value)}
            className={transactionInputClass}
          >
            <option value="">{t("uncategorized")}</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id} data-icon={c.emoji}>
                {c.name}
              </option>
            ))}
          </Select>
        </label>
      )}
    </section>
  );
}
