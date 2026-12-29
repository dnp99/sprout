"use client";

import { useContext, useId, useRef, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { Pill } from "@/components/ui/Pill";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import type { SelectionOption as SegOption } from "@/components/ui/SegmentedControl";
import { useDesktop } from "@/hooks/useDesktop";
import type { CategoryLookup } from "@/hooks/useCategoryLookup";
import { useMerchantCategory } from "@/hooks/useMerchantCategory";
import { revealTransactionField } from "@/hooks/useTransactionFieldVisibility";
import { transactionRequiredIssues } from "@/lib/transactions/requirements";
import { AmountCalculator } from "./AmountCalculator";
import { EntryAmountSection } from "./EntryAmountSection";
import { EntryDateField } from "./EntryDateField";
import { useReceiptScanFields } from "./ReceiptScan";
import { RecentMerchantChips, SuggestionChips } from "./SuggestionChips";
import { TransactionCategoryPicker } from "./TransactionCategoryPicker";

export const transactionInputClass =
  "transaction-entry-field min-h-11 w-full min-w-0 rounded-[10px] border border-edge px-3 py-2 text-control text-ink placeholder:text-muted focus:border-primary focus:outline-none";

export {
  TransactionDialog,
  TransactionEntryForm,
  TransactionField,
  TransactionSaveDestination,
} from "./TransactionEntryShell";
import { TransactionValidationAttempt, TransactionField } from "./TransactionEntryShell";

export type TransactionCategoryOption = {
  id: string;
  name: string;
  emoji?: string;
  parentId?: string | null;
};

/** Layout is independent of store/domain. Only ledger-specific extras are slots;
 * cents-style typing and the numbered keypad feed the same amount callback. */
export function TransactionEntryFields({
  context,
  amountCents,
  income,
  onAmountKey,
  onAmountChange,
  merchant,
  onMerchantChange,
  merchantRequired = false,
  date,
  onDateChange,
  categoryId,
  onCategoryChange,
  categories,
  categoryRequired = true,
  categoryFieldLabel,
  categoryPlaceholder,
  categoryDisabled = false,
  suggestCategories,
  onCreateCategory,
  afterCategory,
  note,
  onNoteChange,
  noteMaxLength = 280,
  mode,
  modeOptions,
  onModeChange,
  notice,
  lockedValues,
  children,
  afterFields,
  dateCompanion,
  companionInDetails = false,
  detailsHint,
  frequentCategories,
  recentMerchants,
  categoryForMerchant,
  extrasInDetails = false,
  detailsOpen = false,
}: {
  extrasInDetails?: boolean;
  /** Start More details expanded, e.g. when an edited record already has values. */
  detailsOpen?: boolean;
  context?: ReactNode;
  amountCents: number;
  income: boolean;
  onAmountKey: (key: string) => void;
  onAmountChange: (cents: number) => void;
  merchant: string;
  onMerchantChange: (value: string) => void;
  merchantRequired?: boolean;
  date: string;
  onDateChange: (value: string) => void;
  categoryId: string;
  onCategoryChange: (id: string) => void;
  categories: TransactionCategoryOption[];
  categoryRequired?: boolean;
  categoryFieldLabel?: string;
  categoryPlaceholder?: string;
  categoryDisabled?: boolean;
  /** Spending only: what the category menu offers first, and how it adds a new one. */
  suggestCategories?: () => string[];
  onCreateCategory?: (name: string) => Promise<string>;
  afterCategory?: ReactNode;
  note: string;
  onNoteChange: (value: string) => void;
  noteMaxLength?: number;
  mode: string;
  modeOptions?: SegOption<string>[];
  onModeChange?: (value: string) => void;
  notice?: ReactNode;
  /** Read-only amount and date (a Personal copy of a group share). Replaces
   * the amount entry, type control and date field, which then can't change. */
  lockedValues?: ReactNode;
  children?: ReactNode;
  afterFields?: ReactNode;
  dateCompanion?: ReactNode;
  /** Phones: the companion is optional (Business), so it waits in More details. */
  companionInDetails?: boolean;
  /** Phones: what More details holds, shown under its heading. */
  detailsHint?: string;
  /** Most-used categories shown as quick-pick chips under the category field. */
  frequentCategories?: TransactionCategoryOption[];
  /** Recently entered merchant names shown as quick-pick chips under merchant. */
  recentMerchants?: string[];
  /** New spending only: the category a merchant is known by. */
  categoryForMerchant?: CategoryLookup;
}) {
  const id = useId();
  const t = useTranslations("addFlow");
  const entry = useTranslations("transactionEntry");
  const desktop = useDesktop(1280);
  const mobile = !useDesktop();
  const compactLayout = mobile || desktop;
  const attempted = useContext(TransactionValidationAttempt);
  const receipt = useReceiptScanFields(mobile);
  const { scan, scanPending, scanField, clearScanStatus } = receipt;
  const autoCategory = useMerchantCategory({
    lookup: categoryForMerchant,
    merchant,
    categoryId,
    onChange: onCategoryChange,
    settled: scan?.status,
  });
  const changeMerchant = (value: string) => {
    clearScanStatus();
    onMerchantChange(value);
    autoCategory.suggest(value);
  };
  const chooseCategory = (value: string) => {
    autoCategory.release();
    onCategoryChange(value);
  };
  const requiredText = useTranslations("transactionRequirements");
  const [touched, setTouched] = useState({
    amount: false,
    category: false,
    merchant: false,
    date: false,
  });
  const merchantRef = useRef<HTMLInputElement>(null);
  const dateRef = useRef<HTMLButtonElement>(null);
  const categoryRef = useRef<HTMLDivElement>(null);
  const focusField = (field: HTMLElement | null) => {
    if (!field) return;
    field.focus({ preventScroll: true });
    const region = field.closest<HTMLElement>(".transaction-entry-scroll");
    if (region) revealTransactionField(region, field);
  };
  const categoryLocked = categoryDisabled || (!categories.length && !onCreateCategory);
  const nextCategory = () => {
    if (categoryLocked) return;
    const field =
      categoryRef.current?.querySelector<HTMLButtonElement>('button[role="combobox"]') ??
      categoryRef.current?.querySelector<HTMLSelectElement>("select");
    if (!field || field.disabled) return;
    focusField(field);
    field.click();
  };
  const issues = transactionRequiredIssues({ amountCents, categoryId });
  // Desktop: entering an amount starts the draft, so missing fields show at once.
  // Phones stay quiet until Save, which is always tappable and names them.
  const revealRequired = attempted || (!mobile && amountCents > 0);
  const shown = (field: keyof typeof touched) => revealRequired || (!mobile && touched[field]);
  const amountError =
    (attempted || (!mobile && touched.amount)) && issues.includes("amountRequired");
  const categoryError =
    categoryRequired && shown("category") && issues.includes("categoryRequired");
  const merchantError = merchantRequired && shown("merchant") && !merchant.trim();
  const dateError = shown("date") && !date;
  const touchAmount = () => setTouched((value) => ({ ...value, amount: true }));
  const amountKey = (key: string) => {
    touchAmount();
    clearScanStatus();
    onAmountKey(key);
  };
  const nextMerchant = () => {
    touchAmount();
    if (amountCents <= 0) return;
    // Synchronous focus inside the user's key/tap gesture preserves iOS's
    // keyboard handoff; delayed focus would require another tap to type.
    focusField(merchantRef.current);
  };
  const extraFields = (
    <>
      {mobile && companionInDetails && dateCompanion}
      {extrasInDetails && children}
      <TransactionField label={t("note")}>
        <textarea
          rows={2}
          maxLength={noteMaxLength}
          value={note}
          onChange={(event) => onNoteChange(event.target.value)}
          className={transactionInputClass}
        />
      </TransactionField>
      {afterFields}
    </>
  );
  // Type leads the form: it scopes which categories apply, so it renders above
  // the category field rather than near the footer.
  const modeControl =
    modeOptions && onModeChange && !lockedValues ? (
      <div className="transaction-mode-control">
        <SegmentedControl
          appearance="surface"
          shape="rounded"
          label={modeOptions.map((option) => option.label).join(" / ")}
          options={modeOptions}
          value={mode}
          onChange={onModeChange}
        />
      </div>
    ) : null;
  const categoryField = (
    <div
      ref={categoryRef}
      onBlurCapture={(event) => {
        const next = event.relatedTarget as HTMLElement | null;
        // Portaled options remain part of this field's editing interaction.
        if (next?.closest('[role="listbox"], [data-transaction-category-picker]')) return;
        if (!event.currentTarget.contains(next))
          setTouched((value) => ({ ...value, category: true }));
      }}
    >
      <TransactionField label={categoryFieldLabel ?? t("category")} required={categoryRequired}>
        <TransactionCategoryPicker
          categories={categories}
          label={categoryFieldLabel ?? t("category")}
          invalid={categoryError}
          describedBy={categoryError ? `${id}-category-error` : undefined}
          required={categoryRequired}
          value={categoryId}
          disabled={categoryLocked}
          onChange={chooseCategory}
          suggest={suggestCategories}
          onCreate={onCreateCategory}
          placeholder={
            categoryPlaceholder ?? t(categoryRequired ? "chooseCategory" : "uncategorized")
          }
          className={transactionInputClass}
        />
      </TransactionField>
      {categoryError && (
        <p id={`${id}-category-error`} role="alert" className="mt-1.5 text-xs text-danger">
          {requiredText("categoryRequired")}
        </p>
      )}
      {autoCategory.filled && (
        <p role="status" className="mt-1.5 text-meta text-muted">
          {entry(
            autoCategory.filled.source === "rule" ? "categoryFromRule" : "categoryFromHistory",
            { name: autoCategory.filled.merchant },
          )}
        </p>
      )}
      {/* On phones the shortcuts have done their job once a category is set. */}
      {frequentCategories && frequentCategories.length > 0 && !(mobile && categoryId) && (
        <SuggestionChips label={entry("frequent")}>
          {frequentCategories.map((option) => {
            const active = option.id === categoryId;
            return (
              <Pill
                key={option.id}
                selected={active}
                disabled={categoryDisabled}
                icon={option.emoji ? <span aria-hidden="true">{option.emoji}</span> : undefined}
                onClick={() => {
                  setTouched((value) => ({ ...value, category: true }));
                  chooseCategory(option.id);
                }}
              >
                {option.name}
              </Pill>
            );
          })}
        </SuggestionChips>
      )}
      {afterCategory}
    </div>
  );
  const merchantField = (
    <div>
      {compactLayout || lockedValues ? (
        <label htmlFor={`${id}-merchant`} className="text-[12px] font-semibold text-muted">
          {entry("merchant")}
          {merchantRequired && (
            <span aria-hidden="true" className="text-danger">
              {" "}
              *
            </span>
          )}
        </label>
      ) : (
        <AmountCalculator
          cents={amountCents}
          onApply={(cents) => {
            touchAmount();
            onAmountChange(cents);
          }}
        >
          <label htmlFor={`${id}-merchant`} className="text-[12px] font-semibold text-muted">
            {entry("merchant")}
            {merchantRequired && (
              <span aria-hidden="true" className="text-danger">
                {" "}
                *
              </span>
            )}
          </label>
        </AmountCalculator>
      )}
      <div {...scanField} className="receipt-scan-field">
        <input
          ref={merchantRef}
          id={`${id}-merchant`}
          required={merchantRequired}
          aria-required={merchantRequired}
          aria-invalid={merchantError || undefined}
          aria-describedby={merchantError ? `${id}-merchant-error` : undefined}
          onBlur={() => setTouched((value) => ({ ...value, merchant: true }))}
          maxLength={120}
          value={merchant}
          onChange={(event) => changeMerchant(event.target.value)}
          enterKeyHint="next"
          onKeyDown={(event) => {
            if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
            event.preventDefault();
            setTouched((value) => ({ ...value, merchant: true }));
            if (merchantRequired && !merchant.trim()) return;
            if (!date) focusField(dateRef.current);
            else nextCategory();
          }}
          placeholder={entry("merchantExample")}
          className={transactionInputClass}
        />
      </div>
      {merchantError && (
        <p id={`${id}-merchant-error`} role="alert" className="mt-1.5 text-xs text-danger">
          {entry("merchantRequired")}
        </p>
      )}
      {recentMerchants && recentMerchants.length > 0 && (
        <RecentMerchantChips
          names={recentMerchants}
          disabled={scanPending}
          onPick={(name) => {
            setTouched((value) => ({ ...value, merchant: true }));
            changeMerchant(name);
          }}
        />
      )}
    </div>
  );
  const companionBeside = !mobile && !!dateCompanion && !lockedValues;
  const showCompanion = !(mobile && companionInDetails) && !!dateCompanion;
  return (
    <>
      {context}
      {lockedValues}
      {!lockedValues && (
        <EntryAmountSection
          id={id}
          mobile={mobile}
          desktop={desktop}
          cents={amountCents}
          income={income}
          invalid={amountError}
          receipt={receipt}
          onKey={amountKey}
          onApply={(cents) => {
            touchAmount();
            clearScanStatus();
            onAmountChange(cents);
          }}
          onNext={nextMerchant}
          onTouched={touchAmount}
        />
      )}
      {modeControl}
      {/* A known merchant fills its category, so it comes first. */}
      {merchantField}
      {categoryField}
      {notice}
      {(!lockedValues || showCompanion) && (
        <div
          className={`transaction-date-details grid gap-3 ${companionBeside ? "grid-cols-2" : "grid-cols-1"}`}
        >
          {!lockedValues && (
            <EntryDateField
              id={id}
              mobile={mobile}
              shortcuts={mobile || !dateCompanion}
              value={date}
              invalid={dateError}
              scanField={scanField}
              fieldClass={transactionInputClass}
              inputRef={dateRef}
              onChange={(value) => {
                clearScanStatus();
                onDateChange(value);
              }}
              onTouched={() => setTouched((value) => ({ ...value, date: true }))}
              onNext={nextCategory}
            />
          )}
          {showCompanion && dateCompanion}
        </div>
      )}
      {!extrasInDetails && children}
      <details
        open={detailsOpen || undefined}
        className="transaction-more-details rounded-[10px] border border-edge"
      >
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between px-3 text-control font-semibold text-ink [&::-webkit-details-marker]:hidden">
          <span className={mobile && detailsHint ? "py-2" : undefined}>
            {entry("moreDetails")}
            {mobile && detailsHint && (
              <span className="block text-meta font-normal text-muted">{detailsHint}</span>
            )}
          </span>
          <ChevronDown size={16} aria-hidden="true" />
        </summary>
        <div className="space-y-3 px-3 pb-3">{extraFields}</div>
      </details>
    </>
  );
}
