"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { MoreHorizontal, Wallet } from "lucide-react";
import { PersonalShareMark } from "./PersonalShareMark";
import { Popover } from "@/components/ui/Popover";
import { Checkbox } from "@/components/ui/Checkbox";
import { Modal } from "@/components/ui/overlays";
import { EntitySymbol } from "@/components/ui/EntitySymbol";
import { RecordedTime } from "@/components/shared/RecordedTime";
import { RecordSummary } from "@/components/shared/RecordSummary";
import { RowArrow } from "@/components/web/DesktopTransactionRow";
import { useFormatters } from "@/i18n/useFormatters";
import type { GroupEntry, GroupSnapshot } from "@/lib/groups/dto";
import { groupCategoryLabel } from "@/lib/groups/category-tree";
import { groupIncomeSourceName } from "@/lib/groups/income-source-label";
import { transactionSplitBreakdown } from "@/lib/groups/split-breakdown";
import { GroupSplitBreakdown } from "./GroupSplitBreakdown";
import { GroupRowCategory } from "./GroupRowCategory";
import { GroupSplitPopover } from "./GroupSplitPopover";
import { SplitBadge } from "./SplitBadge";
import { buttonClass, dangerClass, primaryClass } from "./ui";
import { CategoryPath } from "@/components/shared/CategoryPath";
import { recordName } from "@/lib/record-name";

/** Merchant, category, payer, then amount with its split and the arrow. */
const GROUP_COLUMNS =
  "grid grid-cols-[minmax(108px,1.8fr)_minmax(84px,1.2fr)_minmax(72px,1fr)_158px] items-center gap-2";
const GROUP_COLUMNS_SELECTING =
  "grid grid-cols-[24px_minmax(108px,1.8fr)_minmax(84px,1.2fr)_minmax(72px,1fr)_158px] items-center gap-2";

export function GroupTransactionRow({
  entry,
  data,
  desktop,
  selected,
  selecting,
  disabled,
  onToggle,
  onOpen,
  onEdit,
  onRefund,
  onDelete,
  recentlyEdited,
  selectionDisabled = false,
  categoryDisabled = false,
  refresh,
  showDate = true,
}: {
  entry: GroupEntry;
  data: GroupSnapshot;
  desktop: boolean;
  selected: boolean;
  selecting: boolean;
  disabled: boolean;
  onToggle: () => void;
  onOpen: () => void;
  onEdit: () => void;
  onRefund: () => void;
  onDelete: () => void;
  recentlyEdited: boolean;
  selectionDisabled?: boolean;
  /** Another write is settling, so a category change would be refused. */
  categoryDisabled?: boolean;
  refresh: (background?: boolean) => Promise<void>;
  /** Rows under a day heading leave the date to it. */
  showDate?: boolean;
}) {
  const t = useTranslations("groups"),
    personalText = useTranslations("groupPersonal"),
    txns = useTranslations("txns"),
    fmt = useFormatters();
  const income = entry.kind === "income";
  const category = income ? undefined : data.categories.find((c) => c.id === entry.categoryId);
  const payer = data.members.find((m) => m.id === entry.payerId)?.name ?? t("sharedFunds");
  const name = recordName(entry.merchant || t(entry.kind));
  const categoryName = income
    ? (groupIncomeSourceName(data, entry) ?? txns("unassignedIncome"))
    : groupCategoryLabel(data.categories, entry.categoryId) || t("uncategorized");
  const icon = category?.emoji ?? (income ? "💰" : "🏷️");
  const breakdown = transactionSplitBreakdown(data, entry);
  const splitControl = breakdown && !selecting && (
    <GroupSplitPopover
      breakdown={breakdown}
      members={data.members}
      desktop={desktop}
      disabled={disabled}
    />
  );
  // Plan 036: only the viewer's own links reach their snapshot.
  const linked = !!data.personal?.linkedEntryIds.includes(entry.id);
  const date = showDate ? fmt.txnSearchDate(`${entry.occurredOn}T12:00:00Z`) : undefined;
  const merchant = (
    <span className="block min-w-0">
      <span className="flex min-w-0 items-center gap-2">
        <span className="truncate font-semibold">{name}</span>
        {/* While selecting, a tap anywhere on the row must still select it. */}
        {!desktop && linked && !selecting && <PersonalShareMark inRow />}
        {!desktop && linked && selecting && (
          <Wallet size={13} strokeWidth={2} aria-hidden className="shrink-0 text-primary" />
        )}
        {desktop && <SplitBadge entry={entry} />}
        {desktop && recentlyEdited && (
          <span className="shrink-0 rounded-full bg-primary-soft px-1.5 text-[10px] text-primary">
            {t("recentlyEdited")}
          </span>
        )}
      </span>
      {desktop && (entry.note || date) && (
        <span className="block truncate text-meta font-normal text-muted">
          {[date, entry.note].filter(Boolean).join(" · ")}
        </span>
      )}
    </span>
  );
  if (desktop)
    return (
      <article
        data-selected={selected}
        data-highlight={recentlyEdited}
        // The merchant button is the keyboard's way in; its click bubbles here.
        onClick={disabled ? undefined : selecting ? onToggle : onOpen}
        className={`record-row txrow ${selecting ? GROUP_COLUMNS_SELECTING : GROUP_COLUMNS} min-h-14 cursor-pointer border-t border-edge px-3 text-[12.5px] ${selected ? "bg-primary-soft" : "bg-card hover:bg-track"}`}
      >
        {selecting && (
          <span onClick={(event) => event.stopPropagation()}>
            <Checkbox
              disabled={disabled || selectionDisabled}
              checked={selected}
              onChange={onToggle}
              label={t("bulkSelectRecord", { name })}
            />
          </span>
        )}
        <div className="flex min-h-14 min-w-0 items-center gap-2">
          <button
            type="button"
            className="flex min-h-14 min-w-0 items-center gap-2 text-left"
            aria-label={
              selecting ? t("bulkSelectRecord", { name }) : `${t("recordDetails")}: ${name}`
            }
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-track text-[11px] font-semibold">
              {name.slice(0, 1).toUpperCase()}
            </span>
            {merchant}
          </button>
          {linked && !selecting && <PersonalShareMark />}
          {linked && selecting && (
            <Wallet size={13} strokeWidth={2} aria-hidden className="shrink-0 text-primary" />
          )}
        </div>
        {income || selecting || data.group.archivedAt ? (
          <span className="flex min-w-0 items-center gap-2" title={categoryName}>
            <EntitySymbol emoji={icon} color={category?.color} size={16} />
            <CategoryPath label={categoryName} />
          </span>
        ) : (
          <GroupRowCategory
            entry={entry}
            data={data}
            disabled={disabled || categoryDisabled}
            refresh={refresh}
          />
        )}
        <span className="truncate text-muted" title={payer}>
          {payer}
        </span>
        {/* Keep amounts aligned even when a record has no split control. */}
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_32px_36px] items-center">
          <strong
            className={`min-w-0 break-words text-right tabular-nums ${entry.kind === "income" ? "text-green" : "text-ink"}`}
          >
            {fmt.money(entry.amountCents, { signed: true })}
          </strong>
          {/* The shares open here, not the record. */}
          <span onClick={(event) => event.stopPropagation()}>{splitControl}</span>
          <RowArrow />
        </div>
      </article>
    );
  return (
    <article
      data-selected={selected}
      data-highlight={recentlyEdited}
      className={`record-row cozy-transaction-row flex items-center gap-3 rounded-[14px] px-[15px] py-1.5 ${selected ? "bg-primary-soft" : "bg-card"}`}
    >
      {selecting && (
        <Checkbox
          disabled={disabled || selectionDisabled}
          checked={selected}
          onChange={onToggle}
          label={t("bulkSelectRecord", { name })}
        />
      )}
      <button
        type="button"
        className="flex min-h-14 min-w-0 flex-1 items-center gap-3 text-left"
        disabled={selecting && (disabled || selectionDisabled)}
        onClick={selecting ? onToggle : onOpen}
        aria-label={selecting ? t("bulkSelectRecord", { name }) : `${t("recordDetails")}: ${name}`}
        aria-description={linked ? personalText("inPersonal") : undefined}
      >
        <span className="transaction-row-icon shrink-0">
          <EntitySymbol emoji={icon} color={category?.color} size={20} />
        </span>
        <span className="min-w-0 flex-1 text-body">
          {merchant}
          <RecordSummary
            category={category?.name ?? categoryName}
            date={showDate ? fmt.txnDate(`${entry.occurredOn}T12:00:00Z`) : undefined}
          />
          <span className="flex min-w-0 items-center gap-1.5 text-meta text-muted">
            <span className="truncate">
              {t("paidBy")} {payer}
            </span>
            <SplitBadge entry={entry} />
            {recentlyEdited && <span className="shrink-0 text-[10px]">{t("recentlyEdited")}</span>}
          </span>
          <span className="transaction-recorded-time">
            <RecordedTime value={entry.createdAt} />
          </span>
        </span>
        <strong
          className={`transaction-row-amount shrink-0 text-body tabular-nums ${entry.kind === "income" || entry.kind === "refund" ? "text-green" : "text-ink"}`}
        >
          {fmt.money(entry.amountCents, { signed: true })}
        </strong>
      </button>
      {splitControl}
      {!selecting && (
        <GroupRowActions
          entry={entry}
          disabled={disabled}
          archived={!!data.group.archivedAt}
          onOpen={onOpen}
          onEdit={onEdit}
          onRefund={onRefund}
          onDelete={onDelete}
        />
      )}
    </article>
  );
}
function GroupRowActions({
  entry,
  disabled,
  archived,
  onOpen,
  onEdit,
  onRefund,
  onDelete,
}: {
  entry: GroupEntry;
  disabled: boolean;
  archived: boolean;
  onOpen: () => void;
  onEdit: () => void;
  onRefund: () => void;
  onDelete: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ left: 0, top: 0 });
  const t = useTranslations("groups"),
    tx = useTranslations("txns");
  return (
    <Popover
      open={open}
      onClose={() => setOpen(false)}
      className="relative flex items-center justify-end"
    >
      <button
        type="button"
        disabled={disabled}
        data-ledger-row-actions
        aria-label={tx("rowActions")}
        aria-expanded={open}
        onClick={(event) => {
          const box = event.currentTarget.getBoundingClientRect();
          setPosition({
            left: Math.max(8, box.right - 160),
            top: Math.max(8, Math.min(box.bottom + 4, window.innerHeight - 200)),
          });
          setOpen(!open);
        }}
        className="flex h-11 w-8 items-center justify-center rounded-[8px] text-muted hover:bg-track lg:w-11"
      >
        <MoreHorizontal size={17} />
      </button>
      {open && (
        <div
          style={position}
          className="fixed z-[70] w-40 rounded-[12px] border border-edge bg-card p-1.5 shadow-lg"
        >
          {[
            [t("recordDetails"), onOpen],
            ...(!archived
              ? [
                  [t("edit"), onEdit],
                  ...(entry.kind === "expense" ? [[t("refund"), onRefund]] : []),
                ]
              : []),
          ].map(([label, action]) => (
            <button
              key={String(label)}
              type="button"
              className="flex min-h-11 w-full items-center rounded-[8px] px-3 text-left text-[12px] text-ink hover:bg-track"
              onClick={() => {
                setOpen(false);
                (action as () => void)();
              }}
            >
              {String(label)}
            </button>
          ))}
          {!archived && (
            <button
              type="button"
              data-destructive-action=""
              className="flex min-h-11 w-full items-center rounded-[8px] px-3 text-left text-[12px] text-danger hover:bg-track"
              onClick={() => {
                setOpen(false);
                onDelete();
              }}
            >
              {tx("delete")}
            </button>
          )}
        </div>
      )}
    </Popover>
  );
}
export function GroupTransactionDetail({
  entry,
  data,
  onClose,
  onEdit,
  onRefund,
  onDelete,
}: {
  entry: GroupEntry;
  data: GroupSnapshot;
  onClose: () => void;
  onEdit: () => void;
  onRefund: () => void;
  onDelete: () => void;
}) {
  const t = useTranslations("groups"),
    txns = useTranslations("txns"),
    fmt = useFormatters();
  const breakdown = transactionSplitBreakdown(data, entry);
  const member = (id: string | null) =>
    data.members.find((m) => m.id === id)?.name ?? t("sharedFunds");
  return (
    <Modal title={recordName(entry.merchant || t(entry.kind))} onClose={onClose}>
      <div className="space-y-4 text-[13px]">
        <p className="text-2xl font-bold tabular-nums">
          {fmt.money(entry.amountCents, { signed: true })}
        </p>
        <p>
          {t(entry.kind)} · {fmt.txnSearchDate(`${entry.occurredOn}T12:00:00Z`)}
        </p>
        <p>
          {entry.kind === "income"
            ? (groupIncomeSourceName(data, entry) ?? txns("unassignedIncome"))
            : groupCategoryLabel(data.categories, entry.categoryId) || t("uncategorized")}
        </p>
        <p>
          {t("paidBy")} · {member(entry.payerId)}
        </p>
        {entry.note && <p className="whitespace-pre-wrap">{entry.note}</p>}
        <p className="text-muted">
          {t("recordedBy")} · {member(entry.authorId)}
          <RecordedTime value={entry.createdAt} />
        </p>
        {entry.updatedAt && entry.version > 0 && (
          <p className="text-muted">
            {t("lastEdited")} · {new Date(entry.updatedAt).toLocaleString(fmt.locale)}
          </p>
        )}
        {breakdown && (
          <section className="border-t border-edge pt-3">
            <GroupSplitBreakdown breakdown={breakdown} members={data.members} />
            <SplitBadge entry={entry} />
          </section>
        )}
        {!data.group.archivedAt && (
          <div className="flex flex-wrap gap-2">
            <button type="button" className={`action-button ${primaryClass}`} onClick={onEdit}>
              {t("edit")}
            </button>
            {entry.kind === "expense" && (
              <button type="button" className={`action-button ${buttonClass}`} onClick={onRefund}>
                {t("refund")}
              </button>
            )}
            <button
              type="button"
              data-destructive-action=""
              className={`action-button ${dangerClass}`}
              onClick={onDelete}
            >
              {txns("delete")}
            </button>
          </div>
        )}
      </div>
    </Modal>
  );
}
