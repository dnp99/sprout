"use client";

import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { EntitySymbol } from "@/components/ui/EntitySymbol";
import { IconAction } from "@/components/ui/IconAction";
import { ProgressBar } from "@/components/ui/ProgressBar";
import type { BudgetCategoryRow, BudgetGroup } from "@/lib/budget-view";
import { formatMoney } from "@/lib/format";
import { useStore } from "@/state/store";
import { BudgetLeft, METER } from "./BudgetRow";
import { FamilyToggle, HiddenOver, type FamilyDisclosure } from "./FamilyToggle";
import { usePlannedAmount, type BudgetPlanning } from "./usePlannedAmount";

/** Every line shares these tracks, so figures line up across sections. The last one is
 *  the pencil's, and only there when rows have one. */
const grid = (pencil: boolean) =>
  `grid items-center gap-x-3 px-[18px] ${
    pencil
      ? "grid-cols-[minmax(0,1fr)_7rem_5.5rem_7rem_2.75rem]"
      : "grid-cols-[minmax(0,1fr)_7rem_5.5rem_7rem]"
  }`;
/** Makes a whole line pressable while its amount stays a separate button above it. */
const STRETCHED = "after:absolute after:inset-0 after:content-['']";

/** Column names above the desktop list. Rows repeat them for screen readers. */
export function BudgetColumnHeadings({ pencil }: { pencil: boolean }) {
  const t = useTranslations("budget");
  return (
    <div
      aria-hidden="true"
      className={`${grid(pencil)} border border-transparent text-right text-label font-semibold text-muted`}
    >
      <span />
      <span>{t("planned")}</span>
      <span>{t("spent")}</span>
      <span>{t("left")}</span>
    </div>
  );
}

function Figures({
  planned,
  spentCents,
  leftCents,
}: {
  planned: ReactNode;
  spentCents: number;
  /** Null when there is no budget this spending counts against. */
  leftCents: number | null;
}) {
  const t = useTranslations("budget");
  const locale = useStore((s) => s.locale);
  const money = (cents: number) => formatMoney(cents, { locale });
  const cell = "text-right text-body font-medium tabular-nums text-ink";
  return (
    <>
      <div className={cell}>
        <span className="sr-only">{t("planned")} </span>
        {planned}
      </div>
      <div className={cell}>
        <span className="sr-only">{t("spent")} </span>
        {money(spentCents)}
      </div>
      <div className={cell}>
        <span className="sr-only">{t("left")} </span>
        {leftCents === null ? (
          <span className="text-muted">–</span>
        ) : leftCents < 0 ? (
          <BudgetLeft cents={leftCents} />
        ) : (
          <span className="font-semibold text-green">{money(leftCents)}</span>
        )}
      </div>
    </>
  );
}

/** One category on desktop, or a family's heading. */
export function BudgetColumnsRow({
  row,
  name = row.name,
  onOpen,
  onEdit,
  planning,
  onStartEdit,
  nested = false,
  general = false,
  gutter = false,
  family,
}: {
  row: BudgetCategoryRow;
  name?: string;
  onOpen: (categoryId: string, general?: boolean) => void;
  onEdit?: (categoryId: string) => void;
  planning?: BudgetPlanning;
  onStartEdit?: () => void;
  nested?: boolean;
  /** Spending filed on the parent itself: its heading has the amount and the pencil. */
  general?: boolean;
  /** Leaves room for the chevron that parents in this section have. */
  gutter?: boolean;
  family?: FamilyDisclosure;
}) {
  const actions = useTranslations("groups");
  const { status } = row;
  const planned = status === "over" || status === "near" || status === "ok";
  const { cell, message } = usePlannedAmount({
    // The parent's amount is on the heading, and must not look like a second one here.
    row: general ? { ...row, budgetCents: 0 } : row,
    name,
    planning,
    editable: !general && (row.childrenCents !== undefined || row.canBudget !== false),
    onStart: onStartEdit,
  });
  return (
    <div
      className={`relative border-t border-edge py-1.5 first:border-t-0 ${grid(!!onEdit)} ${gutter ? "!pl-[46px]" : ""}`}
    >
      {family && <FamilyToggle name={name} {...family} className="absolute left-1 top-1.5" />}
      <button
        type="button"
        onClick={() => onOpen(row.categoryId, general)}
        className={`flex min-h-11 min-w-0 items-center gap-2 text-left text-[14px] text-ink ${nested ? "font-medium" : "font-bold"} ${STRETCHED}`}
      >
        <span className="flex h-7 w-7 flex-none items-center justify-center rounded-[8px] bg-track">
          <EntitySymbol emoji={row.emoji} />
        </span>
        <span className="min-w-0">
          <span className="block truncate" title={name}>
            {name}
          </span>
          <span className="block text-label empty:hidden">
            <HiddenOver family={family} />
          </span>
        </span>
      </button>
      <Figures
        planned={cell}
        spentCents={row.spentCents}
        leftCents={planned ? row.remainingCents : null}
      />
      {onEdit && !general && (
        <IconAction
          action="edit"
          label={actions("editCategory")}
          onClick={() => onEdit(row.categoryId)}
          className="relative z-10 rounded-[8px] text-muted transition-colors hover:text-primary"
        />
      )}
      {planned && (
        <ProgressBar
          percent={row.progressPercent}
          color={METER[status]}
          height={7}
          className="col-span-4 mb-1.5 mt-0.5"
        />
      )}
      {message && <div className="col-span-4 pb-1.5 text-right">{message}</div>}
    </div>
  );
}

/** A section's own line. In a group it is also the family's heading, with its amount. */
export function BudgetColumnsHeading({
  group,
  family,
  open,
  onToggle,
  percent,
  color,
  overLabel,
  planning,
  onStartEdit,
  pencil,
}: {
  group: BudgetGroup;
  family?: BudgetCategoryRow | null;
  open: boolean;
  onToggle: () => void;
  percent: number;
  color: string;
  overLabel?: string;
  planning?: BudgetPlanning;
  onStartEdit?: () => void;
  pencil: boolean;
}) {
  const t = useTranslations("budget");
  const { cell, message } = usePlannedAmount({
    row: family ?? { ...EMPTY_ROW, budgetCents: group.budgetCents },
    name: group.label,
    planning,
    editable: !!family && (family.childrenCents !== undefined || family.canBudget !== false),
    onStart: onStartEdit,
  });
  return (
    <div className={`budget-section-head relative py-3 ${grid(pencil)}`}>
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className={`flex min-h-11 min-w-0 items-center gap-3 text-left ${STRETCHED}`}
      >
        <ChevronRight
          size={16}
          strokeWidth={2.2}
          aria-hidden="true"
          className={`flex-none text-muted ${open ? "rotate-90" : ""}`}
        />
        <span className="min-w-0">
          <span className="block truncate text-[15px] font-bold text-ink">{group.label}</span>
          <span className="block text-label font-medium text-muted">
            {t("categoryCount", { count: group.rowCount })}
            {overLabel && (
              <>
                {" · "}
                <span className="font-semibold budget-over">{overLabel}</span>
              </>
            )}
          </span>
        </span>
      </button>
      <Figures
        planned={cell}
        spentCents={group.spentCents}
        leftCents={group.budgetCents > 0 ? group.remainingCents : null}
      />
      {group.budgetCents > 0 && (
        <ProgressBar percent={percent} color={color} height={7} className="col-span-4 mt-2" />
      )}
      {message && <div className="col-span-4 pt-1.5 text-right">{message}</div>}
    </div>
  );
}

const EMPTY_ROW: BudgetCategoryRow = {
  categoryId: "",
  name: "",
  emoji: "",
  color: "",
  budgetCents: 0,
  spentCents: 0,
  remainingCents: 0,
  progressPercent: 0,
  status: "ok",
  canBudget: false,
};
