"use client";

import { Trash2, Users } from "lucide-react";
import { ConfirmAction } from "@/components/ui/ConfirmAction";
import { appendAmountKey } from "@/lib/amount-entry";
import {
  TransactionEntryForm,
  TransactionEntryFields,
  TransactionField,
  transactionInputClass,
} from "./TransactionEntryForm";
import { RecordedTime } from "@/components/shared/RecordedTime";
import { useDesktop } from "@/hooks/useDesktop";
import { useMoveToGroup } from "@/hooks/useMoveToGroup";
import { usePersonalCategoryMenu } from "@/hooks/useCategoryMenu";
import { usePersonalQuickPicks } from "@/hooks/useEntryQuickPicks";

import { formatBudgetInput, parseMoneyInput } from "@/lib/format";
import { Select } from "@/components/ui/Select";

import { useEffect, useMemo, useState } from "react";
import { useTransactionToast } from "./useTransactionToast";
import { useToast } from "@/components/ui/Toast";
import { merchantKey } from "@/lib/import/normalize";
import { occurredAtInputValue } from "@/lib/transactions/occurredAt";
import { BankAccountLine } from "./BankAccountLine";
import { GroupLinkPanel } from "./GroupLinkPanel";
import type { TxnKind } from "@/lib/import/types";
import type { Transaction } from "@/lib/types";
import { useStore } from "@/state/store";
import { useShallow } from "zustand/react/shallow";
import { useTranslations } from "next-intl";
import { AddIncomeSourceField } from "./AddIncomeSourceField";

/** Edit a transaction's merchant, amount, category and note (shared by the web
 *  modal and the mobile detail screen). Amount is edited as a positive dollar
 *  value; the original income/expense sign is preserved. */
export function EditTransactionForm({
  txn,
  onDone,
  onBusyChange,
  onDirtyChange,
  onSaved = onDone,
}: {
  txn: Transaction;
  onDone: () => void;
  onBusyChange?: (busy: boolean) => void;
  onDirtyChange?: (dirty: boolean) => void;
  /** After a plain save, where the form can stay open. Deleting and moving still finish it. */
  onSaved?: () => void;
}) {
  const t = useTranslations("addFlow");
  const tTxns = useTranslations("txns");
  const { showToast } = useToast();
  const toast = useTransactionToast();
  const {
    categories,
    businesses,
    incomeSources,
    saveIncomeSource,
    transactions,
    updateTransaction,
    deleteTransaction,
  } = useStore(
    useShallow((s) => ({
      categories: s.categories,
      businesses: s.businesses,
      incomeSources: s.incomeSources,
      saveIncomeSource: s.saveIncomeSource,
      transactions: s.transactions,
      updateTransaction: s.updateTransaction,
      deleteTransaction: s.deleteTransaction,
    })),
  );

  const locale = useStore((s) => s.locale);
  const [merchant, setMerchant] = useState(txn.merchant);
  const [amount, setAmount] = useState(formatBudgetInput(Math.abs(txn.amountCents), locale));
  // Use the user's local calendar day, not the UTC date embedded in the ISO.
  const [date, setDate] = useState(occurredAtInputValue(txn.occurredAt));
  const [categoryId, setCategoryId] = useState(txn.categoryId ?? "");
  const [incomeSourceId, setIncomeSourceId] = useState(txn.incomeSourceId ?? "");
  const [businessId, setBusinessId] = useState(txn.businessId ?? "");
  const savedKind: TxnKind =
    txn.kind === "reimbursement" ? "reimbursement" : txn.isIncome ? "income" : "expense";
  const [kind, setKind] = useState<TxnKind>(savedKind);
  const [note, setNote] = useState(txn.note ?? "");
  const [excludeFromBudget, setExcludeFromBudget] = useState(Boolean(txn.excludeFromBudget));
  const [applyToMerchant, setApplyToMerchant] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    onBusyChange?.(busy);
  }, [busy, onBusyChange]);
  const categoryMenu = usePersonalCategoryMenu();
  const addSource = kind === "income" && (
    <AddIncomeSourceField
      disabled={busy}
      onCreate={async (name) => {
        setBusy(true);
        try {
          setIncomeSourceId(await saveIncomeSource({ name, emoji: "💰", expectedMonthlyCents: 0 }));
        } finally {
          setBusy(false);
        }
      }}
    />
  );

  // How many *other* transactions from this same merchant would change if we
  // applied the chosen category to all of them. Matched on the normalized
  // merchant so store numbers / formatting don't split the group.
  const similarCount = useMemo(() => {
    if (!categoryId) return 0;
    const pattern = merchantKey(merchant);
    if (!pattern) return 0;
    return transactions.filter(
      (t) =>
        t.id !== txn.id &&
        (t.categoryId ?? "") !== categoryId &&
        merchantKey(t.merchant) === pattern,
    ).length;
  }, [transactions, txn.id, merchant, categoryId]);

  // Only offer "apply to all" when the category actually changed and there are
  // other rows to update.
  const categoryChanged = categoryId !== (txn.categoryId ?? "");
  // Reimbursements are individual repayments, never a merchant-wide category rule.
  const offerApply = kind === "expense" && categoryChanged && similarCount > 0;

  // A group share's amount, date and type mirror the group record (plan 036).
  const groupLink = txn.groupLink;
  const canMove = useMoveToGroup()(txn) !== undefined;
  const openMove = useStore((s) => s.set);
  const magnitude = groupLink ? Math.abs(txn.amountCents) : (parseMoneyInput(amount, locale) ?? 0);
  // Compared with the record, so undoing an edit by hand counts as no change.
  const edited =
    merchant.trim() !== txn.merchant.trim() ||
    magnitude !== Math.abs(txn.amountCents) ||
    kind !== savedKind ||
    date !== occurredAtInputValue(txn.occurredAt) ||
    categoryId !== (txn.categoryId ?? "") ||
    incomeSourceId !== (txn.incomeSourceId ?? "") ||
    businessId !== (txn.businessId ?? "") ||
    note.trim() !== (txn.note ?? "").trim() ||
    excludeFromBudget !== Boolean(txn.excludeFromBudget);
  useEffect(() => {
    onDirtyChange?.(edited);
  }, [edited, onDirtyChange]);
  async function save(thenMove = false) {
    if (!merchant.trim()) return setError(t("merchantRequired"));
    if (!(magnitude > 0)) return setError(t("amountGt0"));

    const saved = {
      merchant: merchant.trim(),
      amountCents: groupLink ? txn.amountCents : kind === "expense" ? -magnitude : magnitude,
    };
    setBusy(true);
    setError("");
    try {
      await updateTransaction(txn.id, {
        ...saved,
        categoryId: kind === "income" ? null : categoryId || null,
        incomeSourceId: kind === "income" ? incomeSourceId || null : null,
        businessId: businessId || null,
        kind,
        note: note.trim() || null,
        excludeFromBudget,
        occurredAt: groupLink ? undefined : date || undefined,
        applyToMerchant: offerApply && applyToMerchant,
      });
      setBusy(false); // the side panel keeps this form open
      (thenMove ? onDone : onSaved)();
      if (thenMove)
        openMove({
          groupMoveTxn: {
            ...txn,
            ...saved,
            categoryId: categoryId || null,
            categoryName: categories.find((c) => c.id === categoryId)?.name ?? "",
            note: note.trim() || null,
            occurredAt: date ? `${date}T12:00:00.000Z` : txn.occurredAt,
          },
        });
      else toast.saved(saved);
    } catch (e) {
      showToast(tTxns("transactionUpdateFailed"), "error");
      setError(e instanceof Error ? e.message : t("saveError"));
      setBusy(false);
    }
  }

  // Unsaved edits are saved first, so moving never drops what was just typed.
  function moveToGroup() {
    if (edited) return void save(true);
    onDone();
    openMove({ groupMoveTxn: txn });
  }

  async function remove() {
    // The record leaves the screen at once, so its editor closes with it; the
    // toast reports the outcome, and a failure puts the row back in the list.
    onDone();
    try {
      await deleteTransaction(txn.id);
      toast.deleted(txn);
    } catch {
      showToast(tTxns("transactionDeleteFailed"), "error");
    }
  }

  // Shown beside the category (not inside More details) because it appears the
  // moment the category changes and must not be hidden in a collapsed section.
  const applyControl = !txn.isIncome && offerApply && (
    <button
      type="button"
      onClick={() => setApplyToMerchant((v) => !v)}
      aria-pressed={applyToMerchant}
      className="mt-2 flex items-start gap-3 rounded-xl border border-primary/30 bg-peach-soft/50 px-3 py-2.5 text-left"
    >
      <span
        className={`mt-0.5 flex h-5 w-5 flex-none items-center justify-center rounded-md border-2 ${
          applyToMerchant ? "border-primary bg-primary text-onprimary" : "border-control bg-card"
        }`}
      >
        {applyToMerchant ? "✓" : ""}
      </span>
      <span className="min-w-0 text-[12.5px] font-semibold text-ink">
        Also apply to the {similarCount} other “{merchant.trim()}”{" "}
        {similarCount === 1 ? "transaction" : "transactions"} and future ones.
      </span>
    </button>
  );
  // Business sits beside the date, where Group puts "Paid by".
  const businessField = (
    <TransactionField label={t("business")}>
      <Select
        aria-label={t("business")}
        value={businessId}
        onChange={(e) => setBusinessId(e.target.value)}
        className={transactionInputClass}
      >
        <option value="">{t("noBusiness")}</option>
        {businesses.map((business) => (
          <option data-icon={business.emoji} key={business.id} value={business.id}>
            {business.name}
          </option>
        ))}
      </Select>
    </TransactionField>
  );
  // Collapsed by default, but never hide a saved value: open when the record
  // already has a note, is excluded from the budget or (phones) has a business.
  const desktop = useDesktop();
  const [detailsOpen] = useState(
    Boolean(txn.note?.trim() || txn.excludeFromBudget || (!desktop && txn.businessId)),
  );
  const { frequentCategories, recentMerchants } = usePersonalQuickPicks(kind !== "income");
  const budgetControl = (
    <button
      type="button"
      onClick={() => setExcludeFromBudget((v) => !v)}
      aria-pressed={excludeFromBudget}
      className="flex items-center gap-3 rounded-xl border border-track bg-card px-3 py-2.5 text-left"
    >
      <span
        className={`flex h-6 w-10 flex-none items-center rounded-full p-0.5 transition-colors ${
          excludeFromBudget ? "bg-primary" : "bg-track"
        }`}
      >
        <span
          className={`h-5 w-5 rounded-full bg-white transition-transform ${
            excludeFromBudget ? "translate-x-4" : ""
          }`}
        />
      </span>
      <span className="min-w-0">
        <span className="block text-[13px] font-semibold text-ink">Exclude from budget</span>
        <span className="block text-[11.5px] font-semibold text-muted">
          For transfers, credit-card & loan payments — kept out of spending totals.
        </span>
      </span>
    </button>
  );
  const changeAmount = (cents: number) => setAmount(formatBudgetInput(cents, locale));
  return (
    <TransactionEntryForm
      editing
      onSubmit={() => void save()}
      disabled={!edited}
      incomplete={!merchant.trim() || magnitude <= 0}
      busy={busy}
      error={error}
      secondaryActions={
        <>
          <ConfirmAction
            type="button"
            onClick={() => void remove()}
            disabled={busy}
            className="action-button min-h-11 lg:mr-auto rounded-[10px] border border-danger px-4 text-control font-semibold text-danger disabled:opacity-50"
          >
            <Trash2 size={16} aria-hidden="true" />
            {tTxns("delete")}
          </ConfirmAction>
          {canMove && kind === "expense" && (
            <button
              type="button"
              onClick={moveToGroup}
              disabled={busy}
              className="action-button min-h-11 rounded-[10px] border border-edge bg-card px-4 text-control font-semibold text-ink disabled:opacity-50"
            >
              <Users size={16} aria-hidden="true" />
              {tTxns("moveToGroup")}
            </button>
          )}
        </>
      }
    >
      <TransactionEntryFields
        context={<BankAccountLine account={txn.bankAccount} />}
        extrasInDetails
        companionInDetails
        detailsOpen={detailsOpen}
        dateCompanion={businessField}
        frequentCategories={frequentCategories}
        recentMerchants={recentMerchants}
        amountCents={magnitude}
        income={kind !== "expense"}
        onAmountKey={(key) => changeAmount(appendAmountKey(magnitude, key))}
        onAmountChange={changeAmount}
        merchant={merchant}
        onMerchantChange={setMerchant}
        merchantRequired
        date={date}
        onDateChange={setDate}
        categoryId={kind === "income" ? incomeSourceId : categoryId}
        onCategoryChange={kind === "income" ? setIncomeSourceId : setCategoryId}
        categories={kind === "income" ? incomeSources : categories}
        suggestCategories={
          kind === "income" ? undefined : () => categoryMenu.suggest(merchant, categoryId)
        }
        onCreateCategory={kind === "income" ? undefined : categoryMenu.create}
        categoryRequired={false}
        categoryFieldLabel={kind === "income" ? t("incomeSource") : undefined}
        categoryPlaceholder={kind === "income" ? t("unassignedIncome") : undefined}
        afterCategory={
          <>
            {addSource}
            {applyControl}
          </>
        }
        note={note}
        onNoteChange={setNote}
        mode={kind}
        modeOptions={[
          { value: "expense", label: t("expense") },
          { value: "income", label: t("income") },
          { value: "reimbursement", label: t("reimbursement") },
        ]}
        onModeChange={(value) => setKind(value as TxnKind)}
        afterFields={<RecordedTime value={txn.createdAt} />}
        lockedValues={
          groupLink && (
            <GroupLinkPanel
              link={groupLink}
              amountCents={txn.amountCents}
              occurredAt={txn.occurredAt}
            />
          )
        }
      >
        {budgetControl}
      </TransactionEntryFields>
    </TransactionEntryForm>
  );
}
