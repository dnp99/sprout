"use client";

import { transactionRequiredIssues } from "@/lib/transactions/requirements";
import { appendAmountKey } from "@/lib/amount-entry";
import { orderGroupCategories } from "@/lib/groups/category-tree";
import { Select } from "@/components/ui/Select";

import { groupToday } from "@/lib/groups/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Trash2, Undo2, Wallet } from "lucide-react";
import { useTranslations } from "next-intl";
import { useFormatters } from "@/i18n/useFormatters";
import { savedSplit } from "@/lib/groups/split";
import { estimateExpenseSplit, transactionSplitBreakdown } from "@/lib/groups/split-breakdown";
import { sameCustomSplit } from "@/lib/groups/custom-split";
import { groupCategorySuggestions, newGroupCategory } from "@/hooks/useCategoryMenu";
import { useGroupCategoryLookup } from "@/hooks/useCategoryLookup";
import { useEntryQuickPicks } from "@/hooks/useEntryQuickPicks";
import type { GroupSnapshot, GroupEntry } from "@/lib/groups/dto";
import type { GroupOperation } from "@/lib/groups/validation";
import { buttonClass, dangerClass } from "./ui";
import { useDeleteEntry } from "./useDeleteEntry";
import { EntrySplitSection } from "./EntrySplitSection";
import { useCustomSplit } from "./useCustomSplit";
import { PersonalShareOption } from "./PersonalShareOption";
import { usePersonalShare } from "./usePersonalShare";
import { PageAlert } from "@/components/ui/PageAlert";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { AddIncomeSourceField } from "@/components/shared/AddIncomeSourceField";
import {
  TransactionEntryFields,
  TransactionEntryForm,
  TransactionField as Field,
  transactionInputClass as entryInputClass,
} from "@/components/shared/TransactionEntryForm";

export type DraftFields = {
  cents: number;
  merchant: string;
  note: string;
  date: string;
  kind: string;
};

/** Recording an existing Personal purchase here instead (see MoveToGroupDialog). */
type MovingPurchase = {
  id: string;
  picker: ReactNode;
  submitLabel: string;
  groupCategoryId: string;
  personalCategoryId: string | null;
  /** Says what happens to the purchase, given the share Personal will keep. */
  outcome: (shareCents: number) => string;
  /** Asked before saving: others see the expense at once, and there is no undo. */
  confirm: { title: string; warning: string; action: string; cancel: string };
};

type Run = (op: GroupOperation) => Promise<{ id?: string; token?: string } | null>;
/** Original drafts are saved independently; financial edits may queue split review. */
export function EntryForm({
  data,
  existing,
  refund,
  run,
  busy,
  onDone,
  onDirtyChange,
  initialDate,
  onRefund,
  draft,
  destinationNotice,
  move,
}: {
  data: GroupSnapshot;
  existing: GroupEntry | null;
  refund: GroupEntry | null;
  run: Run;
  busy: boolean;
  onDone: () => void;
  /** An existing record's form differs from what is saved. */
  onDirtyChange?: (dirty: boolean) => void;
  initialDate?: string;
  onRefund?: (entry: GroupEntry) => void;
  destinationNotice?: string;
  move?: MovingPurchase;
  draft?: DraftFields & {
    onChange: (patch: Partial<DraftFields>) => void;
    onAmountKey: (key: string) => void;
  };
}) {
  const requiredText = useTranslations("transactionRequirements");
  const entry = useTranslations("addFlow");
  const t = useTranslations("groups");
  const txns = useTranslations("txns");
  const personalText = useTranslations("groupPersonal");
  const fmt = useFormatters();
  const [localDraft, setLocalDraft] = useState<DraftFields>(() => ({
    kind: existing?.kind ?? (refund ? "refund" : "expense"),
    cents: existing ? Math.abs(existing.amountCents) : 0,
    merchant: existing?.merchant ?? refund?.merchant ?? "",
    note: existing?.note ?? "",
    date: existing?.occurredOn ?? initialDate ?? groupToday(),
  }));
  const { kind, cents, merchant, note, date } = draft ?? localDraft;
  const update = (patch: Partial<DraftFields>) => {
    if (draft) draft.onChange(patch);
    else setLocalDraft((previous) => ({ ...previous, ...patch }));
  };
  const [payer, setPayer] = useState(existing ? (existing.payerId ?? "") : data.group.memberId),
    [category, setCategory] = useState(
      existing?.categoryId ?? refund?.categoryId ?? move?.groupCategoryId ?? "",
    );
  const [sourceId, setSourceId] = useState(existing?.incomeSourceId ?? "");
  const income = kind === "income";
  const categoryId = income ? null : category || null;
  const newEntryIssues = transactionRequiredIssues({ amountCents: cents, categoryId, income });
  const settlement = existing?.settlement ?? true;
  const [includeNextSplit, setIncludeNextSplit] = useState(true);
  const [error, setError] = useState("");
  const { deleteEntry, confirmation } = useDeleteEntry(run);
  const memberOptions = data.members.filter(
    (m) =>
      m.status === "active" ||
      m.id === existing?.payerId ||
      existing?.shares.some((s) => s.memberId === m.id),
  );
  const custom = useCustomSplit(data, existing, { kind, payerId: payer, cents });
  const splitChanged =
    existing &&
    savedSplit(existing) &&
    (cents !== Math.abs(existing.amountCents) ||
      category !== (existing.categoryId ?? "") ||
      payer !== (existing.payerId ?? "") ||
      !sameCustomSplit(existing.customSplit, custom.value) ||
      date !== existing.occurredOn ||
      settlement !== existing.settlement);
  // An untouched calculated record shows what was applied, not today's rule.
  const splitPreview =
    existing && savedSplit(existing) && !splitChanged
      ? transactionSplitBreakdown(data, existing)
      : kind === "expense" && category
        ? estimateExpenseSplit(data, {
            kind,
            payerId: payer,
            amountCents: cents,
            categoryId: category,
            customSplit: custom.value,
          })
        : null;
  const share = usePersonalShare(
    data,
    {
      kind,
      cents,
      categoryId,
      payerId: payer || null,
      occurredOn: date,
      merchant,
      customSplit: custom.value,
    },
    existing,
    refund,
    move?.personalCategoryId ?? undefined,
  );
  // Compared with the record, so undoing an edit by hand counts as no change.
  const unchanged =
    !!existing &&
    cents === Math.abs(existing.amountCents) &&
    merchant.trim() === existing.merchant.trim() &&
    note.trim() === (existing.note ?? "").trim() &&
    date === existing.occurredOn &&
    payer === (existing.payerId ?? "") &&
    category === (existing.categoryId ?? "") &&
    sourceId === (existing.incomeSourceId ?? "") &&
    (custom.payload === undefined || sameCustomSplit(existing.customSplit, custom.payload)) &&
    !share.changed;
  const dirty = !!existing && !unchanged;
  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [confirmMove, setConfirmMove] = useState(false);
  const save = async (removalConfirmed = false, moveConfirmed = false) => {
    if (busy || data.group.archivedAt) return;
    if (share.needsRemoveConfirm && !removalConfirmed) {
      setConfirmRemove(true);
      return;
    }
    setError("");
    // Shared fields render required errors beside their controls.
    if (!existing && newEntryIssues.length) return;
    if (custom.blocked) return;
    if (!cents || cents < 0) {
      setError(t("validAmount"));
      return;
    }
    // Last, so the question is only asked about a move that can be saved.
    if (move && !moveConfirmed) {
      setConfirmMove(true);
      return;
    }
    try {
      const result = await run({
        type: "entry",
        entry: {
          id: existing?.id,
          version: existing?.version,
          kind: kind as "expense" | "income" | "refund",
          amountCents: cents,
          merchant,
          note,
          occurredOn: date,
          categoryId,
          ...(income && { incomeSourceId: sourceId || null }),
          payerId: payer || null,
          refundOf: refund?.id ?? existing?.refundOf ?? null,
          settlement: settlement && !!payer,
          splitMethod: (existing?.splitMethod ?? "equal") as "equal" | "percentage",
          participants: [],
          includeNextSplit,
          ...(custom.payload !== undefined && { customSplit: custom.payload }),
          reason: "",
        },
        ...(share.payload && { personalShare: share.payload }),
        ...(move && { movePersonalId: move.id }),
      });
      if (result) onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : t("failed"));
    }
  };
  // Quick-picks derived from the group's own ledger, matching the Personal form.
  const ledger = data.reportEntries ?? data.entries ?? [];
  const records = useMemo(
    () =>
      ledger.map((e) => ({
        categoryId: e.categoryId,
        kind: e.kind,
        merchant: e.merchant,
        date: e.occurredOn,
      })),
    [ledger],
  );
  const { frequentCategories, recentMerchants } = useEntryQuickPicks(
    records,
    data.categories,
    !(income || kind === "refund"),
  );
  const categoryForMerchant = useGroupCategoryLookup(data);
  const createCategory = async (name: string) => {
    const id = (await run(newGroupCategory(name)))?.id;
    if (!id) throw new Error(t("failed"));
    return id;
  };
  const moveOutcome = move?.outcome(share.enabled ? (share.basis?.shareCents ?? 0) : 0);
  const submitLabel =
    move?.submitLabel ??
    (!existing && cents > 0
      ? entry(income ? "saveIncomeAmount" : "saveExpenseAmount", { amount: fmt.money(cents) })
      : undefined);
  return (
    <TransactionEntryForm
      submitLabel={submitLabel}
      onSubmit={() => {
        void save();
      }}
      disabled={busy || !!data.group.archivedAt || unchanged}
      incomplete={!cents || custom.blocked || (!existing && newEntryIssues.length > 0)}
      busy={busy}
      editing={!!existing}
      error={error}
      secondaryActions={
        <>
          {existing && (
            <button
              type="button"
              disabled={busy || !!data.group.archivedAt}
              data-destructive-action=""
              className={`action-button lg:mr-auto ${dangerClass}`}
              onClick={() => void deleteEntry(existing, onDone)}
            >
              <Trash2 size={16} aria-hidden="true" />
              {txns("delete")}
            </button>
          )}
          {existing?.kind === "expense" && onRefund && (
            <button
              type="button"
              className={`action-button ${buttonClass} lg:hidden`}
              disabled={busy || !!data.group.archivedAt}
              onClick={() => onRefund(existing)}
            >
              <Undo2 size={16} aria-hidden="true" />
              {t("refund")}
            </button>
          )}
        </>
      }
    >
      <TransactionEntryFields
        context={move?.picker}
        frequentCategories={frequentCategories}
        recentMerchants={recentMerchants}
        categoryForMerchant={existing || kind !== "expense" ? undefined : categoryForMerchant}
        amountCents={cents}
        income={income}
        onAmountKey={(key) => {
          if (draft) draft.onAmountKey(key);
          else
            setLocalDraft((previous) => ({
              ...previous,
              cents: appendAmountKey(previous.cents, key),
            }));
        }}
        onAmountChange={(cents) => update({ cents })}
        merchant={merchant}
        onMerchantChange={(merchant) => update({ merchant })}
        date={date}
        onDateChange={(date) => update({ date })}
        categoryId={income ? sourceId : category}
        onCategoryChange={income ? setSourceId : setCategory}
        categoryRequired={!existing && !income}
        categoryFieldLabel={income ? entry("incomeSource") : undefined}
        categoryPlaceholder={income ? entry("unassignedIncome") : undefined}
        categoryDisabled={kind === "refund"}
        suggestCategories={
          kind === "expense" ? () => groupCategorySuggestions(data, merchant, category) : undefined
        }
        onCreateCategory={kind === "expense" ? createCategory : undefined}
        categories={
          income
            ? (data.incomeSources ?? [])
            : orderGroupCategories(data.categories)
                .filter((c) => !c.archived || c.id === category)
                .map((c) => ({
                  id: c.id,
                  name: c.name,
                  parentId: c.parentId,
                  emoji: c.emoji,
                }))
        }
        afterCategory={
          income &&
          !data.group.archivedAt && (
            <AddIncomeSourceField
              disabled={busy}
              onCreate={async (name) => {
                const result = await run({ type: "incomeSource", name });
                if (result?.id) setSourceId(result.id);
              }}
            />
          )
        }
        note={note}
        onNoteChange={(note) => update({ note })}
        noteMaxLength={1000}
        mode={kind}
        modeOptions={
          !existing && !refund && !move
            ? [
                { value: "expense", label: t("expense") },
                { value: "income", label: t("income") },
              ]
            : undefined
        }
        onModeChange={(kind) => update({ kind: kind as DraftFields["kind"] })}
        notice={
          <>
            {destinationNotice && (
              <p role="status" className="rounded-[10px] bg-track p-3 text-sm text-ink">
                {destinationNotice}
              </p>
            )}
            {(refund || kind === "refund") && (
              <p className="rounded-[10px] bg-track p-3 text-sm text-muted">{t("refundHint")}</p>
            )}
            {refund && !category && (
              <p role="alert" className="text-xs text-danger">
                {requiredText("refundCategory")}
              </p>
            )}
          </>
        }
        dateCompanion={
          <Field label={t(kind === "expense" ? "paidBy" : "receivedBy")}>
            <Select
              aria-label={t(kind === "expense" ? "paidBy" : "receivedBy")}
              value={payer}
              onChange={(e) => setPayer(e.target.value)}
              className={entryInputClass}
            >
              <option value="">{t("sharedFunds")}</option>
              {memberOptions.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                  {m.status !== "active" ? ` (${t("formerMember")})` : ""}
                </option>
              ))}
            </Select>
          </Field>
        }
      >
        <EntrySplitSection
          data={data}
          custom={custom}
          preview={splitPreview}
          amountCents={cents}
          ready={cents > 0 && !!category}
          disabled={busy || !!data.group.archivedAt}
        />
        {share.visible && (
          <PersonalShareOption
            basis={share.basis}
            enabled={share.enabled}
            onEnabledChange={share.setEnabled}
            categoryId={share.categoryId}
            onCategoryChange={share.setCategoryId}
            categories={share.showCategory ? share.personalCategories : []}
            disabled={busy || !!data.group.archivedAt}
            incomplete={cents <= 0}
            splitIssue={!!custom.issue}
          />
        )}
        {moveOutcome && (
          <p
            role="status"
            data-move-outcome=""
            className="rounded-[10px] bg-track p-3 text-sm text-ink"
          >
            {moveOutcome}
          </p>
        )}
        {move && confirmMove && (
          <ConfirmDialog
            title={move.confirm.title}
            message={
              <>
                {moveOutcome} {move.confirm.warning}
              </>
            }
            confirmLabel={move.confirm.action}
            cancelLabel={move.confirm.cancel}
            destructive={false}
            onCancel={() => setConfirmMove(false)}
            onConfirm={() => {
              setConfirmMove(false);
              void save(false, true);
            }}
          />
        )}
        {share.refundEffect !== null && share.refundEffect > 0 && (
          <PageAlert
            icon={Wallet}
            title={personalText("refundEffect", { amount: fmt.money(share.refundEffect) })}
          />
        )}
        {confirmation}
        {confirmRemove && (
          <ConfirmDialog
            title={personalText("removeTitle")}
            message={personalText("removeMessage", {
              amount: fmt.money(share.linkedAmountCents),
            })}
            confirmLabel={personalText("removeConfirm")}
            onCancel={() => setConfirmRemove(false)}
            onConfirm={() => {
              setConfirmRemove(false);
              void save(true);
            }}
          />
        )}
        {splitChanged && (
          <div className="rounded-[10px] bg-track p-3">
            <label className="flex min-h-11 items-center gap-3 text-sm">
              <input
                type="checkbox"
                checked={includeNextSplit}
                onChange={(e) => setIncludeNextSplit(e.target.checked)}
              />
              {t("includeNextSplit")}
            </label>
            <p className="mt-1 text-xs text-muted">{t("includeNextSplitHint")}</p>
          </div>
        )}
      </TransactionEntryFields>
    </TransactionEntryForm>
  );
}
