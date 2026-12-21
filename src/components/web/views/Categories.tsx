"use client";
import { Tabs, TabList, TabPanel } from "@/components/ui/Tabs";
import { BudgetAddAction } from "@/components/shared/BudgetAddAction";

import { useMemo, useRef, useState } from "react";
import { AddCategoryForm } from "@/components/shared/AddCategoryForm";
import { BudgetSections } from "@/components/shared/budget-tracking/BudgetSections";
import { MonthlyBudgetCard } from "@/components/shared/budget-tracking/MonthlyBudgetCard";
import { CategoryDetailPanel } from "@/components/shared/CategoryDetailPanel";
import {
  IncomeSourcesBudgetPanel,
  type IncomeSourcesBudgetPanelHandle,
} from "@/components/shared/IncomeSourcesBudgetPanel";
import { Modal } from "@/components/ui/overlays";
import { buildBudgetTrackingView } from "@/lib/budget-view";
import { filterTransactions, sortTransactions } from "@/lib/search";
import { resolveViewMonth } from "@/lib/trends";
import type { Category } from "@/lib/types";
import { useStore } from "@/state/store";
import { useShallow } from "zustand/react/shallow";
import { useFormatters } from "@/i18n/useFormatters";
import { useTranslations } from "next-intl";

export function Categories() {
  const t = useTranslations("budget");
  const fmt = useFormatters();
  const { user, categories, recurring, transactions, viewMonthKey, webBudgets, set } = useStore(
    useShallow((s) => ({
      user: s.user,
      categories: s.categories,
      recurring: s.recurring,
      transactions: s.transactions,
      viewMonthKey: s.viewMonthKey,
      webBudgets: s.webBudgets,
      set: s.set,
    })),
  );
  const [editing, setEditing] = useState<Category | null>(null);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [tab, setTab] = useState<"expenses" | "income">("expenses");
  const incomePanelRef = useRef<IncomeSourcesBudgetPanelHandle>(null);

  const monthKey = resolveViewMonth(viewMonthKey, transactions);
  const view = useMemo(
    () =>
      buildBudgetTrackingView({
        totalBudgetCents: user.budgetPoolCents,
        budgets: webBudgets,
        categories,
        recurring,
        transactions,
        monthKey,
        labels: { fixed: t("fixed"), flexible: t("flexible") },
      }),
    [user.budgetPoolCents, webBudgets, categories, recurring, transactions, monthKey, t],
  );
  const selectedCategory = selectedCategoryId
    ? categories.find((category) => category.id === selectedCategoryId)
    : null;
  const selectedRow = selectedCategoryId
    ? view.groups
        .flatMap((group) => group.rows)
        .find((row) => row.categoryId === selectedCategoryId)
    : null;
  const selectedTransactions = selectedCategoryId
    ? sortTransactions(
        filterTransactions(transactions, { categoryId: selectedCategoryId, monthKey }),
        "date",
        "desc",
      )
    : [];

  const editCategory = (id: string) =>
    setEditing(categories.find((category) => category.id === id) ?? null);

  return (
    <Tabs value={tab} onChange={setTab} stabilize>
      <div className="mt-4">
        {editing && (
          <Modal title="Edit category" onClose={() => setEditing(null)}>
            <div className="mt-4">
              <AddCategoryForm category={editing} onDone={() => setEditing(null)} />
            </div>
          </Modal>
        )}

        <div className="cozy-budget-layout grid grid-cols-[320px_1fr] items-start gap-[18px]">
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
              ) : selectedCategory && selectedRow ? (
                <CategoryDetailPanel
                  category={selectedCategory}
                  spentCents={selectedRow.spentCents}
                  budgetCents={selectedRow.budgetCents}
                  transactions={selectedTransactions}
                  onBack={() => setSelectedCategoryId(null)}
                  onEdit={() => setEditing(selectedCategory)}
                  onOpenTransaction={(id) => set({ webEditTxnId: id })}
                />
              ) : (
                <BudgetSections
                  groups={view.groups}
                  onOpen={editCategory}
                  onEdit={editCategory}
                  onSetBudget={(id) => set({ webEditBudgetOpen: true, budgetFocusId: id })}
                />
              )}
            </TabPanel>
          </div>
        </div>
      </div>
    </Tabs>
  );
}
