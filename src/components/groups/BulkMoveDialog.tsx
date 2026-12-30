"use client";

import { useContext, useId, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { TransactionCategoryPicker } from "@/components/shared/TransactionCategoryPicker";
import {
  TransactionDialog,
  TransactionEntryForm,
  TransactionField,
  transactionInputClass,
} from "@/components/shared/TransactionEntryForm";
import { TransactionValidationAttempt } from "@/components/shared/TransactionEntryShell";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";
import { useGroupCategoryLookup } from "@/hooks/useCategoryLookup";
import { newGroupCategory } from "@/hooks/useCategoryMenu";
import { useFormatters } from "@/i18n/useFormatters";
import { DEFAULT_PERSONAL_PREFS } from "@/lib/group-personal/dto";
import { matchPurchases, planMove } from "@/lib/group-personal/move-plan";
import { MAX_MOVE_PURCHASES } from "@/lib/group-personal/move-validation";
import { orderGroupCategories } from "@/lib/groups/category-tree";
import type { GroupSnapshot } from "@/lib/groups/dto";
import type { GroupOperation } from "@/lib/groups/validation";
import type { Transaction } from "@/lib/types";
import type { GroupSaveResult } from "@/state/groups";
import { useStore } from "@/state/store";
import { PersonalShareOption } from "./PersonalShareOption";
import { useMoveTarget } from "./useMoveTarget";

/** Turns several Personal purchases into group expenses in one save. The page owns
 *  it, because the selection toolbar goes away with the rows it was opened for. */
export function BulkMoveDialog({
  rows,
  skipped,
  onClose,
  onMoved,
}: {
  rows: Transaction[];
  /** Selected records that can't move, such as income. */
  skipped: number;
  onClose: () => void;
  onMoved: () => void;
}) {
  const t = useTranslations("moveToGroup");
  const fmt = useFormatters();
  const router = useRouter();
  const { showToast } = useToast();
  const move = useStore((s) => s.moveToGroup);
  const { groupId, name, data, busy, run, picker, waiting } = useMoveTarget();
  const total = fmt.money(rows.reduce((sum, row) => sum + Math.abs(row.amountCents), 0));

  const save = (operation: GroupOperation) =>
    run(operation, async ({ group }) => {
      const result = await move(
        rows.map((row) => row.id),
        operation,
        group,
      );
      showToast({ title: t("bulkDone", { count: rows.length, name }), detail: total }, "success", {
        label: t("view"),
        onClick: () => router.push(`/groups/${groupId}/transactions`),
      });
      return result;
    });

  return (
    <TransactionDialog
      title={t("title")}
      steady
      groupName={name || undefined}
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      {data ? (
        <BulkMoveForm
          key={groupId}
          rows={rows}
          data={data}
          name={name}
          total={total}
          busy={busy}
          run={save}
          onMoved={onMoved}
        >
          {picker}
          <div className="grid gap-1">
            <p className="text-body font-semibold text-ink">
              {t("bulkSummary", { count: rows.length, total })}
            </p>
            {skipped > 0 && (
              <p className="text-meta text-muted">{t("bulkSkipped", { count: skipped })}</p>
            )}
          </div>
        </BulkMoveForm>
      ) : (
        waiting
      )}
    </TransactionDialog>
  );
}

/** Keyed by group, so another group starts with its own categories and share choice. */
function BulkMoveForm({
  rows,
  data,
  name,
  total,
  busy,
  run,
  onMoved,
  children,
}: {
  rows: Transaction[];
  data: GroupSnapshot;
  name: string;
  total: string;
  busy: boolean;
  run: (operation: GroupOperation) => Promise<GroupSaveResult | null>;
  onMoved: () => void;
  children: ReactNode;
}) {
  const t = useTranslations("moveToGroup");
  const groups = useTranslations("groups");
  const fmt = useFormatters();
  const known = useGroupCategoryLookup(data);
  const prefs = data.personal?.prefs ?? DEFAULT_PERSONAL_PREFS;
  const shareOffered = !!data.personal && prefs.showOption;
  const [categoryId, setCategoryId] = useState("");
  const [enabled, setEnabled] = useState(prefs.lastChecked);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");

  const matches = useMemo(() => matchPurchases(rows, data, known), [rows, data, known]);
  const unmatched = matches.filter((match) => !match.categoryId).length;
  const { purchases, basis, notes, notesWithoutShare } = useMemo(
    () => planMove(matches, data, categoryId),
    [matches, data, categoryId],
  );
  const tooMany = rows.length > MAX_MOVE_PURCHASES;
  const keeps = shareOffered && enabled && basis.shareCents > 0;
  const lostNotes = keeps ? notesWithoutShare : notes;
  const outcome = [
    keeps
      ? t("bulkReplaced", { total, share: fmt.money(basis.shareCents) })
      : t("bulkLeaves", { total }),
    ...(lostNotes ? [t("bulkNotes", { count: lostNotes })] : []),
  ].join(" ");

  const failed = (reason: unknown) =>
    setError(reason instanceof Error ? reason.message : groups("failed"));
  const createCategory = async (label: string) => {
    const id = (await run(newGroupCategory(label)))?.id;
    if (!id) throw new Error(groups("failed"));
    return id;
  };
  const save = async () => {
    setConfirming(false);
    setError("");
    try {
      const result = await run({
        type: "movePurchases",
        purchases,
        ...(shareOffered && { personalShare: { enabled } }),
      });
      if (result) onMoved();
    } catch (reason) {
      failed(reason);
    }
  };

  return (
    <TransactionEntryForm
      submitLabel={t("bulkSubmit", { count: rows.length, name })}
      onSubmit={() => setConfirming(true)}
      disabled={busy || tooMany}
      incomplete={unmatched > 0 && !categoryId}
      busy={busy}
      error={tooMany ? t("bulkTooMany", { max: MAX_MOVE_PURCHASES }) : error}
    >
      {children}
      {unmatched > 0 && (
        <UnmatchedCategory
          count={unmatched}
          data={data}
          value={categoryId}
          disabled={busy}
          onChange={setCategoryId}
          onCreate={createCategory}
        />
      )}
      {unmatched < rows.length && <p className="text-meta text-muted">{t("bulkMatched")}</p>}
      {shareOffered && (
        <PersonalShareOption
          basis={basis}
          enabled={enabled}
          onEnabledChange={setEnabled}
          disabled={busy}
        />
      )}
      <p
        role="status"
        data-move-outcome=""
        className="rounded-[10px] bg-track p-3 text-sm text-ink"
      >
        {outcome}
      </p>
      {confirming && (
        <ConfirmDialog
          title={t("bulkConfirmTitle", { count: rows.length, name })}
          message={
            <>
              {outcome} {t("bulkWarning")}
            </>
          }
          confirmLabel={t("confirm")}
          cancelLabel={t("cancel")}
          destructive={false}
          onCancel={() => setConfirming(false)}
          onConfirm={() => void save()}
        />
      )}
    </TransactionEntryForm>
  );
}

/** One group category for every purchase the group has no match for. Inside the form,
 *  so it can stay quiet until someone tries to save without choosing. */
function UnmatchedCategory({
  count,
  data,
  value,
  disabled,
  onChange,
  onCreate,
}: {
  count: number;
  data: GroupSnapshot;
  value: string;
  disabled: boolean;
  onChange: (id: string) => void;
  onCreate: (name: string) => Promise<string>;
}) {
  const t = useTranslations("moveToGroup");
  const entry = useTranslations("addFlow");
  const required = useTranslations("transactionRequirements");
  const errorId = useId();
  const invalid = useContext(TransactionValidationAttempt) && !value;
  const label = t("bulkCategory", { count });
  return (
    <div>
      <TransactionField label={label} required>
        <TransactionCategoryPicker
          categories={orderGroupCategories(data.categories).filter((c) => !c.archived)}
          label={label}
          required
          invalid={invalid}
          describedBy={invalid ? errorId : undefined}
          value={value}
          disabled={disabled}
          onChange={onChange}
          onCreate={onCreate}
          placeholder={entry("chooseCategory")}
          className={transactionInputClass}
        />
      </TransactionField>
      {invalid && (
        <p id={errorId} role="alert" className="mt-1.5 text-xs text-danger">
          {required("categoryRequired")}
        </p>
      )}
    </div>
  );
}
