"use client";
import { Tabs, TabList, TabPanel } from "@/components/ui/Tabs";
import { BudgetAddAction } from "@/components/shared/BudgetAddAction";

import { useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { AddCategoryForm } from "@/components/shared/AddCategoryForm";
import { BudgetSections } from "@/components/shared/budget-tracking/BudgetSections";
import { MonthlyBudgetCard } from "@/components/shared/budget-tracking/MonthlyBudgetCard";
import { CategoryDetailPanel } from "@/components/shared/CategoryDetailPanel";
import {
  IncomeSourcesBudgetPanel,
  type IncomeSourcesBudgetPanelHandle,
} from "@/components/shared/IncomeSourcesBudgetPanel";
import { Modal } from "@/components/ui/overlays";
import { useToast } from "@/components/ui/Toast";
import { useCategoryPage } from "@/hooks/useCategoryPage";
import { useMonthBudget } from "@/hooks/useMonthBudget";
import { buildBudgetTrackingView } from "@/lib/budget-view";
import { budgetSaveMonth, resolveViewMonth } from "@/lib/trends";
import type { Category } from "@/lib/types";
import { useStore } from "@/state/store";
import { useShallow } from "zustand/react/shallow";
import { useFormatters } from "@/i18n/useFormatters";
import { useTranslations } from "next-intl";

export function Categories() {
  const t = useTranslations("budget");
  const fmt = useFormatters();
  const { categories, recurring, transactions, viewMonthKey, set, saveBudgetPlan } = useStore(
    useShallow((s) => ({
      categories: s.categories,
      recurring: s.recurring,
      transactions: s.transactions,
      viewMonthKey: s.viewMonthKey,
      set: s.set,
      saveBudgetPlan: s.saveBudgetPlan,
    })),
  );
  const { showToast } = useToast();
  const [editing, setEditing] = useState<Category | null>(null);
  /** The category whose spending is open in place of the list. */
  const [selected, setSelected] = useState<{ id: string; own: boolean } | null>(null);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [tab, setTab] = useState<"expenses" | "income">("expenses");
  const incomePanelRef = useRef<IncomeSourcesBudgetPanelHandle>(null);

  const monthKey = resolveViewMonth(viewMonthKey, transactions);
  const { poolCents, budgets } = useMonthBudget(monthKey);
  const view = useMemo(
    () =>
      buildBudgetTrackingView({
        totalBudgetCents: poolCents,
        budgets,
        categories,
        recurring,
        transactions,
        monthKey,
        labels: { fixed: t("fixed"), flexible: t("flexible") },
      }),
    [poolCents, budgets, categories, recurring, transactions, monthKey, t],
  );
  const page = useCategoryPage(selected?.id, selected?.own ?? false);
  const pageRef = useRef<HTMLDivElement>(null);
  const listScroll = useRef(0);
  // The workspace scrolls inside <main>, below the header, rather than the window.
  const viewRef = useRef<HTMLDivElement>(null);
  const scroller = () => viewRef.current?.closest("main");
  const openCategory = (id: string, own = false) => {
    if (!categories.some((category) => category.id === id)) return;
    listScroll.current = scroller()?.scrollTop ?? 0;
    // Before paint, or a page opened from far down the list would start at its end.
    flushSync(() => setSelected({ id, own }));
    scroller()?.scrollTo({ top: 0, behavior: "instant" });
    pageRef.current?.focus({ preventScroll: true });
  };
  const closeCategory = () => {
    flushSync(() => setSelected(null));
    scroller()?.scrollTo({ top: listScroll.current, behavior: "instant" });
  };

  const saveMonth = budgetSaveMonth(monthKey);
  const saveAmount = async (id: string, cents: number) => {
    try {
      await saveBudgetPlan(
        { allocations: { [id]: cents }, expectedIncome: {}, newIncomeSources: [] },
        saveMonth,
      );
    } catch {
      throw new Error(t("planSaveFailed"));
    }
    showToast(t("planSaved"));
  };
  const editCategory = (id: string) =>
    setEditing(categories.find((category) => category.id === id) ?? null);

  return (
    <Tabs value={tab} onChange={setTab} stabilize>
      <div ref={viewRef} className="mt-4">
        {editing && (
          <Modal title="Edit category" onClose={() => setEditing(null)}>
            <div className="mt-4">
              <AddCategoryForm
                category={editing}
                month={monthKey}
                onDone={() => setEditing(null)}
              />
            </div>
          </Modal>
        )}

        <div className="cozy-budget-layout grid items-start gap-[18px] xl:grid-cols-[320px_minmax(0,1fr)]">
          {/* The plan is useful beside either tab, so its summary stays put. */}
          <aside>
            <MonthlyBudgetCard
              view={view}
              monthLabel={fmt.monthKey(monthKey)}
              onEdit={() => set({ webEditBudgetOpen: true })}
            />
          </aside>

          <div className="min-w-0">
            <div className="mb-4 flex items-center justify-between gap-3">
              <TabList
                label="Budget type"
                options={[
                  { value: "expenses", label: t("expenses") },
                  { value: "income", label: t("income") },
                ]}
                shape="rounded"
              />
              <BudgetAddAction
                className="lg:w-auto"
                onClick={() =>
                  tab === "expenses"
                    ? set({ webAddCategoryOpen: true })
                    : incomePanelRef.current?.openAdd()
                }
              >
                {tab === "expenses" ? t("addCategory") : t("addIncomeSource")}
              </BudgetAddAction>
            </div>

            <TabPanel values={["expenses", "income"]}>
              {tab === "income" ? (
                <IncomeSourcesBudgetPanel
                  ref={incomePanelRef}
                  monthKey={monthKey}
                  showAddButton={false}
                />
              ) : page ? (
                <div ref={pageRef} tabIndex={-1} className="outline-none">
                  <CategoryDetailPanel
                    category={page.category}
                    row={page.row}
                    own={page.own}
                    monthLabel={page.monthLabel}
                    transactions={page.transactions}
                    onBack={closeCategory}
                    onEdit={() => setEditing(page.category)}
                    onOpenTransaction={(id) => set({ webEditTxnId: id })}
                  />
                </div>
              ) : (
                <BudgetSections
                  monthKey={monthKey}
                  ledger="personal"
                  groups={view.groups}
                  onOpen={openCategory}
                  onEdit={editCategory}
                  planning={{
                    fromMonth: saveMonth,
                    limitCents: poolCents,
                    allocatedCents: view.allocatedCents,
                    save: saveAmount,
                  }}
                />
              )}
            </TabPanel>
          </div>
        </div>
      </div>
    </Tabs>
  );
}
